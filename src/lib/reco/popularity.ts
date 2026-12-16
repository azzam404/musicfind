import { POPULARITY_WEIGHT } from "./config";
import type { Depth } from "./depth";
import type { RankedCandidate } from "./types";

/**
 * Where each value sits between the lowest (−1) and highest (+1) known value, on a log scale.
 * Unknown values get 0, so they're left as they were.
 */
export function popularityPosition(values: readonly (number | undefined)[]): number[] {
  const logs = values.map((value) => (value === undefined ? undefined : Math.log1p(value)));
  const known = logs.filter((value): value is number => value !== undefined);
  if (known.length < 2) return values.map(() => 0);
  const min = Math.min(...known);
  const max = Math.max(...known);
  if (max === min) return values.map(() => 0);
  return logs.map((value) => (value === undefined ? 0 : ((value - min) / (max - min)) * 2 - 1));
}

/**
 * Re-orders one group's candidates for the chosen depth: rrf × (1 − weight × position), using the
 * Deezer rank found when the candidate was looked up. Songs found through several seeds already
 * have a higher rrf (one contribution per seed), so they keep an edge without always coming first.
 */
export function rerankByPopularity(candidates: readonly RankedCandidate[], depth: Depth): RankedCandidate[] {
  const weight = POPULARITY_WEIGHT[depth];
  const positions = popularityPosition(candidates.map((candidate) => candidate.display?.rank));
  return candidates
    .map((candidate, index) => ({ candidate, score: candidate.rrf * (1 - weight * positions[index]) }))
    .sort((a, b) => b.score - a.score)
    .map(({ candidate }) => candidate);
}
