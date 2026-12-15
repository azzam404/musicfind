import { MAX_TRACKS_PER_ARTIST, MAX_TRACKS_PER_SEED_ARTIST, PLAYLIST_LENGTH } from "./config";
import { primaryArtist, trackKey } from "./normalize";
import type { RankedCandidate, SeedTrack } from "./types";

type SelectOptions = {
  length?: number;
  maxPerArtist?: number;
  maxPerSeedArtist?: number;
};

/**
 * Picks the final playlist from ranked candidates, in order:
 * drops the seed songs themselves (any version) and caps tracks per artist,
 * with a tighter cap for the seeds' own artists so the playlist is about discovery.
 */
export function selectTracks(
  candidates: RankedCandidate[],
  seeds: SeedTrack[],
  options: SelectOptions = {},
): RankedCandidate[] {
  const {
    length = PLAYLIST_LENGTH,
    maxPerArtist = MAX_TRACKS_PER_ARTIST,
    maxPerSeedArtist = MAX_TRACKS_PER_SEED_ARTIST,
  } = options;

  const seedKeys = new Set(seeds.map((seed) => trackKey(seed.artist, seed.title)));
  const seedArtists = new Set(seeds.map((seed) => primaryArtist(seed.artist)));
  const perArtist = new Map<string, number>();
  const picked: RankedCandidate[] = [];

  for (const candidate of candidates) {
    if (picked.length >= length) break;
    if (seedKeys.has(candidate.key)) continue;

    const artist = primaryArtist(candidate.artist);
    const cap = seedArtists.has(artist) ? maxPerSeedArtist : maxPerArtist;
    const count = perArtist.get(artist) ?? 0;
    if (count >= cap) continue;

    perArtist.set(artist, count + 1);
    picked.push(candidate);
  }

  return picked;
}
