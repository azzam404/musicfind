import { mapWithConcurrency } from "@/lib/async";
import { serviceLinks } from "@/lib/links";
import { logError } from "@/lib/log";
import { HYDRATE_CONCURRENCY, PLAYLIST_LENGTH, SPARSE_SEED_THRESHOLD } from "@/lib/reco/config";
import { fuseCandidates } from "@/lib/reco/fuse";
import { selectTracks } from "@/lib/reco/select";
import type { Playlist, PlaylistTrack, RankedCandidate, SeedTrack, SimilarRecording } from "@/lib/reco/types";
import * as deezer from "@/lib/sources/deezer";
import * as listenbrainz from "@/lib/sources/listenbrainz";
import * as musicbrainz from "@/lib/sources/musicbrainz";

/** External calls the engine makes — injectable so the pipeline can be tested without the network. */
export type PlaylistDeps = {
  getTrack: (deezerId: number) => Promise<deezer.DeezerTrackSummary>;
  findTrack: (artist: string, title: string) => Promise<deezer.DeezerTrackSummary | undefined>;
  recordingByIsrc: (isrc: string, title: string) => Promise<musicbrainz.MusicBrainzRecording | undefined>;
  searchRecording: (artist: string, title: string) => Promise<musicbrainz.MusicBrainzRecording | undefined>;
  similarRecordings: (recordingMbid: string) => Promise<SimilarRecording[]>;
};

const defaultDeps: PlaylistDeps = {
  getTrack: deezer.getTrack,
  findTrack: deezer.findTrack,
  recordingByIsrc: musicbrainz.recordingByIsrc,
  searchRecording: musicbrainz.searchRecording,
  similarRecordings: listenbrainz.similarRecordings,
};

async function resolveSeed(deezerId: number, deps: PlaylistDeps): Promise<SeedTrack> {
  const track = await deps.getTrack(deezerId);
  const recording =
    (track.isrc ? await deps.recordingByIsrc(track.isrc, track.title) : undefined) ??
    (await deps.searchRecording(track.artist, track.title));
  return {
    deezerId: track.deezerId,
    title: track.title,
    artist: track.artist,
    isrc: track.isrc,
    artworkUrl: track.artworkUrl,
    recordingMbid: recording?.recordingMbid,
  };
}

async function hydrate(
  candidate: RankedCandidate,
  position: number,
  seedTitles: Map<number, string>,
  deps: PlaylistDeps,
): Promise<PlaylistTrack> {
  let match: deezer.DeezerTrackSummary | undefined;
  try {
    match = await deps.findTrack(candidate.artist, candidate.title);
  } catch (error) {
    // Degrade, don't fail: the track stays in the playlist with links but no preview or artwork.
    logError(error, { step: "hydrate", artist: candidate.artist, title: candidate.title });
  }
  return {
    position,
    title: candidate.title,
    artist: candidate.artist,
    album: match?.album,
    artworkUrl: match?.artworkUrl,
    previewUrl: match?.previewUrl,
    deezerUrl: match?.deezerUrl,
    because: candidate.seedIds.map((id) => seedTitles.get(id)).filter((t): t is string => Boolean(t)),
    links: serviceLinks(candidate.artist, candidate.title),
  };
}

/**
 * Builds a playlist from three Deezer track ids.
 * Phase 1 uses the Intersection strategy only: songs similar to several seeds rank first.
 */
export async function buildPlaylist(seedIds: readonly number[], deps: PlaylistDeps = defaultDeps): Promise<Playlist> {
  const seeds = await Promise.all(seedIds.map((id) => resolveSeed(id, deps)));
  const notes: string[] = [];

  let failures = 0;
  let firstFailure: unknown;
  const lists = await Promise.all(
    seeds.map(async (seed) => {
      if (!seed.recordingMbid) {
        notes.push(`We couldn't match “${seed.title}” to listening data, so it didn't shape this playlist.`);
        return { seed, similar: [] };
      }
      let similar: SimilarRecording[];
      try {
        similar = await deps.similarRecordings(seed.recordingMbid);
      } catch (error) {
        // One seed's bad response shouldn't sink the playlist; we rethrow below if every seed fails.
        logError(error, { step: "similarRecordings", seed: seed.deezerId });
        failures++;
        firstFailure ??= error;
        notes.push(`We couldn't load listening data for “${seed.title}” just now, so it didn't shape this playlist.`);
        return { seed, similar: [] };
      }
      if (similar.length < SPARSE_SEED_THRESHOLD) {
        notes.push(`“${seed.title}” has little listening data yet, so it had less say in this playlist.`);
      }
      return { seed, similar };
    }),
  );

  if (failures > 0 && failures === seeds.filter((seed) => seed.recordingMbid).length) throw firstFailure;

  const picked = selectTracks(fuseCandidates(lists), seeds, { length: PLAYLIST_LENGTH });
  const seedTitles = new Map(seeds.map((seed) => [seed.deezerId, seed.title]));
  const tracks = await mapWithConcurrency(picked, HYDRATE_CONCURRENCY, (candidate, index) =>
    hydrate(candidate, index + 1, seedTitles, deps),
  );

  return { seeds, strategy: "intersection", tracks, notes };
}
