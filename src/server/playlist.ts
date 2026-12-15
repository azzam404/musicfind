import { mapWithConcurrency } from "@/lib/async";
import { serviceLinks } from "@/lib/links";
import { logError } from "@/lib/log";
import {
  DEEZER_CONCURRENCY,
  FALLBACK_ARTISTS,
  MAX_RECORDINGS_PER_SEED,
  PLAYLIST_LENGTH,
  SPARSE_SEED_THRESHOLD,
  TRACKS_PER_FALLBACK_ARTIST,
} from "@/lib/reco/config";
import { fuseCandidates } from "@/lib/reco/fuse";
import { selectInterleaved } from "@/lib/reco/select";
import { chooseStrategy, describeStrategy, groupSeeds, slotQuotas } from "@/lib/reco/strategy";
import type {
  Playlist,
  PlaylistTrack,
  RankedCandidate,
  SeedCandidates,
  SeedTrack,
  SimilarRecording,
} from "@/lib/reco/types";
import * as deezer from "@/lib/sources/deezer";
import * as listenbrainz from "@/lib/sources/listenbrainz";
import * as musicbrainz from "@/lib/sources/musicbrainz";

/** External calls the engine makes — injectable so the pipeline can be tested without the network. */
export type PlaylistDeps = {
  getTrack: (deezerId: number) => Promise<deezer.DeezerTrackSummary>;
  findTrack: (artist: string, title: string) => Promise<deezer.DeezerTrackSummary | undefined>;
  findArtist: (name: string) => Promise<number | undefined>;
  relatedArtists: (artistId: number, limit: number) => Promise<deezer.DeezerArtist[]>;
  artistTopTracks: (artistId: number, limit: number) => Promise<deezer.DeezerTrackSummary[]>;
  recordingsByIsrc: (isrc: string, title: string) => Promise<musicbrainz.MusicBrainzRecording[]>;
  searchRecording: (artist: string, title: string) => Promise<musicbrainz.MusicBrainzRecording | undefined>;
  similarRecordings: (recordingMbid: string) => Promise<SimilarRecording[]>;
  similarArtists: (artistMbid: string) => Promise<listenbrainz.SimilarArtist[]>;
};

const defaultDeps: PlaylistDeps = {
  getTrack: deezer.getTrack,
  findTrack: deezer.findTrack,
  findArtist: deezer.findArtist,
  relatedArtists: deezer.relatedArtists,
  artistTopTracks: deezer.artistTopTracks,
  recordingsByIsrc: musicbrainz.recordingsByIsrc,
  searchRecording: musicbrainz.searchRecording,
  similarRecordings: listenbrainz.similarRecordings,
  similarArtists: listenbrainz.similarArtists,
};

async function resolveSeed(deezerId: number, deps: PlaylistDeps): Promise<SeedTrack> {
  const track = await deps.getTrack(deezerId);
  let recordings = track.isrc ? await deps.recordingsByIsrc(track.isrc, track.title) : [];
  if (recordings.length === 0) {
    const found = await deps.searchRecording(track.artist, track.title);
    recordings = found ? [found] : [];
  }
  return {
    deezerId: track.deezerId,
    title: track.title,
    artist: track.artist,
    deezerArtistId: track.artistId,
    isrc: track.isrc,
    artworkUrl: track.artworkUrl,
    recordingMbids: recordings.map((recording) => recording.recordingMbid),
    artistMbid: recordings.find((recording) => recording.artistMbids.length > 0)?.artistMbids[0],
  };
}

/** Song-level similarity: tries the seed's recordings in turn and keeps the richest list. */
async function songLevel(seed: SeedTrack, deps: PlaylistDeps): Promise<SimilarRecording[]> {
  let best: SimilarRecording[] = [];
  for (const mbid of seed.recordingMbids.slice(0, MAX_RECORDINGS_PER_SEED)) {
    const similar = await deps.similarRecordings(mbid);
    if (similar.length > best.length) best = similar;
    if (best.length >= SPARSE_SEED_THRESHOLD) break;
  }
  return best;
}

/**
 * Artist-level fallback for seeds without enough song-level data: top tracks from similar artists
 * (ListenBrainz listening data first, Deezer's related artists if that comes up short),
 * interleaved so each artist's best track comes before anyone's second.
 */
async function artistLevel(seed: SeedTrack, deps: PlaylistDeps): Promise<SimilarRecording[]> {
  let artistIds: number[] = [];
  if (seed.artistMbid) {
    const similar = (await deps.similarArtists(seed.artistMbid)).slice(0, FALLBACK_ARTISTS);
    const ids = await mapWithConcurrency(similar, DEEZER_CONCURRENCY, (artist) => deps.findArtist(artist.name));
    artistIds = ids.filter((id): id is number => id !== undefined);
  }
  if (artistIds.length < 3 && seed.deezerArtistId) {
    const related = await deps.relatedArtists(seed.deezerArtistId, FALLBACK_ARTISTS);
    artistIds = [...new Set([...artistIds, ...related.map((artist) => artist.id)])].slice(0, FALLBACK_ARTISTS);
  }

  const perArtist = await mapWithConcurrency(artistIds, DEEZER_CONCURRENCY, (id) =>
    deps.artistTopTracks(id, TRACKS_PER_FALLBACK_ARTIST).catch((error: unknown) => {
      logError(error, { step: "artistTopTracks", artistId: id });
      return [];
    }),
  );

  const interleaved: SimilarRecording[] = [];
  for (let round = 0; round < TRACKS_PER_FALLBACK_ARTIST; round++) {
    for (const tracks of perArtist) {
      const track = tracks[round];
      if (!track) continue;
      interleaved.push({
        title: track.title,
        artist: track.artist,
        score: 0,
        display: {
          deezerId: track.deezerId,
          album: track.album,
          artworkUrl: track.artworkUrl,
          previewUrl: track.previewUrl,
          deezerUrl: track.deezerUrl,
        },
      });
    }
  }
  return interleaved;
}

type Gathered = SeedCandidates & { failed?: unknown; usedArtistFallback: boolean };

async function gather(seed: SeedTrack, deps: PlaylistDeps): Promise<Gathered> {
  let similar: SimilarRecording[] = [];
  let failed: unknown;
  try {
    similar = await songLevel(seed, deps);
  } catch (error) {
    // One seed's bad response shouldn't sink the playlist; the caller rethrows if every seed fails.
    logError(error, { step: "similarRecordings", seed: seed.deezerId });
    failed = error;
  }

  if (similar.length >= SPARSE_SEED_THRESHOLD) return { seed, similar, usedArtistFallback: false };

  try {
    const fallback = await artistLevel(seed, deps);
    if (fallback.length > 0) return { seed, similar: [...similar, ...fallback], usedArtistFallback: true };
  } catch (error) {
    logError(error, { step: "artistFallback", seed: seed.deezerId });
    failed ??= error;
  }
  return { seed, similar, failed, usedArtistFallback: false };
}

function noteFor({ seed, similar, failed, usedArtistFallback }: Gathered): string | undefined {
  if (usedArtistFallback) {
    return `“${seed.title}” doesn't have song-level listening data yet, so we used artists similar to ${seed.artist} for its share.`;
  }
  if (failed && similar.length === 0) {
    return `We couldn't load listening data for “${seed.title}” just now, so it didn't shape this playlist.`;
  }
  if (similar.length === 0) {
    return `We couldn't find listening data for “${seed.title}”, so it didn't shape this playlist.`;
  }
  if (similar.length < SPARSE_SEED_THRESHOLD) {
    return `“${seed.title}” has little listening data yet, so it had less say in this playlist.`;
  }
  return undefined;
}

async function hydrate(
  candidate: RankedCandidate,
  position: number,
  seedTitles: Map<number, string>,
  deps: PlaylistDeps,
): Promise<PlaylistTrack> {
  let display = candidate.display;
  if (!display?.previewUrl) {
    try {
      const match = await deps.findTrack(candidate.artist, candidate.title);
      if (match) {
        display = { deezerId: match.deezerId, album: match.album, artworkUrl: match.artworkUrl, previewUrl: match.previewUrl, deezerUrl: match.deezerUrl };
      }
    } catch (error) {
      // Degrade, don't fail: the track stays in the playlist with links but no preview or artwork.
      logError(error, { step: "hydrate", artist: candidate.artist, title: candidate.title });
    }
  }
  return {
    position,
    title: candidate.title,
    artist: candidate.artist,
    ...display,
    because: candidate.seedIds.map((id) => seedTitles.get(id)).filter((t): t is string => Boolean(t)),
    links: serviceLinks(candidate.artist, candidate.title),
  };
}

/**
 * Builds a playlist from three Deezer track ids:
 * resolve seeds → gather similar songs (artist fallback for sparse seeds) → group seeds by shared
 * listeners → pick a strategy → fuse each group → interleave groups by quota → hydrate for display.
 */
export async function buildPlaylist(seedIds: readonly number[], deps: PlaylistDeps = defaultDeps): Promise<Playlist> {
  const seeds = await Promise.all(seedIds.map((id) => resolveSeed(id, deps)));
  const gathered = await Promise.all(seeds.map((seed) => gather(seed, deps)));

  const failures = gathered.filter((g) => g.failed && g.similar.length === 0);
  if (failures.length > 0 && gathered.every((g) => g.similar.length === 0)) throw failures[0].failed;

  const notes = gathered.map(noteFor).filter((note): note is string => Boolean(note));
  const groups = groupSeeds(gathered);
  const strategy = chooseStrategy(groups);
  const quotas = slotQuotas(
    groups.map((group) => group.length),
    PLAYLIST_LENGTH,
  );
  const queues = groups.map((group, index) => ({
    candidates: fuseCandidates(group.map((seedIndex) => gathered[seedIndex])),
    quota: quotas[index],
  }));
  const picked = selectInterleaved(queues, seeds, { length: PLAYLIST_LENGTH });

  const seedTitles = new Map(seeds.map((seed) => [seed.deezerId, seed.title]));
  const tracks = await mapWithConcurrency(picked, DEEZER_CONCURRENCY, (candidate, index) =>
    hydrate(candidate, index + 1, seedTitles, deps),
  );

  return {
    seeds,
    strategy,
    strategyNote: describeStrategy(
      strategy,
      groups,
      seeds.map((seed) => seed.title),
    ),
    tracks,
    notes,
  };
}
