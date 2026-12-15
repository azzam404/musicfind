import { RRF_K } from "./config";
import { trackKey } from "./normalize";
import type { RankedCandidate, SeedCandidates } from "./types";

/**
 * Merges each seed's ranked list into one candidate list (Intersection strategy).
 *
 * - Duplicates (same song, any version) are merged by `trackKey`.
 * - Each appearance adds 1 / (RRF_K + rank) — reciprocal rank fusion, so lists
 *   with different score scales combine without calibration.
 * - Candidates found through more seeds rank first; RRF breaks ties.
 */
export function fuseCandidates(lists: SeedCandidates[]): RankedCandidate[] {
  const byKey = new Map<string, RankedCandidate>();

  for (const { seed, similar } of lists) {
    const seenForSeed = new Set<string>();
    similar.forEach((recording, index) => {
      const key = trackKey(recording.artist, recording.title);
      if (seenForSeed.has(key)) return;
      seenForSeed.add(key);

      const contribution = 1 / (RRF_K + index + 1);
      const existing = byKey.get(key);
      if (existing) {
        existing.rrf += contribution;
        existing.seedIds.push(seed.deezerId);
        existing.mbid ??= recording.mbid;
        existing.display ??= recording.display;
      } else {
        byKey.set(key, {
          key,
          title: recording.title,
          artist: recording.artist,
          mbid: recording.mbid,
          display: recording.display,
          rrf: contribution,
          seedIds: [seed.deezerId],
        });
      }
    });
  }

  return [...byKey.values()].sort((a, b) => b.seedIds.length - a.seedIds.length || b.rrf - a.rrf);
}
