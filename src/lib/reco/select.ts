import { MAX_TRACKS_PER_ARTIST, MAX_TRACKS_PER_SEED_ARTIST, PLAYLIST_LENGTH } from "./config";
import { primaryArtist, trackKey } from "./normalize";
import type { RankedCandidate, SeedTrack } from "./types";

type SelectOptions = {
  length?: number;
  maxPerArtist?: number;
  maxPerSeedArtist?: number;
};

export type CandidateQueue = {
  candidates: RankedCandidate[];
  /** Target number of slots; a queue may go over it when the others run dry. */
  quota: number;
};

/**
 * Fills the playlist from several ranked queues, interleaving them in proportion to their quotas
 * (always taking from the queue that is furthest behind its share).
 *
 * Across all queues: drops the seed songs themselves (any version), never repeats a song, and caps
 * tracks per artist, with a tighter cap for the seeds' own artists so the playlist is about discovery.
 */
export function selectInterleaved(
  queues: CandidateQueue[],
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
  const usedKeys = new Set<string>();
  const perArtist = new Map<string, number>();
  const cursors = queues.map(() => 0);
  const taken = queues.map(() => 0);
  const picked: RankedCandidate[] = [];

  const accept = (candidate: RankedCandidate): boolean => {
    if (seedKeys.has(candidate.key) || usedKeys.has(candidate.key)) return false;
    const artist = primaryArtist(candidate.artist);
    const cap = seedArtists.has(artist) ? maxPerSeedArtist : maxPerArtist;
    const count = perArtist.get(artist) ?? 0;
    if (count >= cap) return false;
    perArtist.set(artist, count + 1);
    usedKeys.add(candidate.key);
    return true;
  };

  while (picked.length < length) {
    // The queue furthest behind its share that still has candidates left.
    let next = -1;
    let lowest = Infinity;
    queues.forEach((queue, index) => {
      if (cursors[index] >= queue.candidates.length) return;
      const share = queue.quota > 0 ? taken[index] / queue.quota : Infinity;
      if (share < lowest) {
        lowest = share;
        next = index;
      }
    });
    if (next === -1) {
      // Only zero-quota queues (or none) have candidates left; let them fill the gaps.
      next = queues.findIndex((queue, index) => cursors[index] < queue.candidates.length);
      if (next === -1) break;
    }

    const queue = queues[next];
    while (cursors[next] < queue.candidates.length) {
      const candidate = queue.candidates[cursors[next]++];
      if (accept(candidate)) {
        picked.push(candidate);
        taken[next]++;
        break;
      }
    }
  }

  return picked;
}

/** Single-queue selection (the Intersection strategy). */
export function selectTracks(
  candidates: RankedCandidate[],
  seeds: SeedTrack[],
  options: SelectOptions = {},
): RankedCandidate[] {
  const length = options.length ?? PLAYLIST_LENGTH;
  return selectInterleaved([{ candidates, quota: length }], seeds, { ...options, length });
}
