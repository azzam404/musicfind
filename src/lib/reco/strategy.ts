import { LINK_THRESHOLD, MIN_SHARED_ARTISTS, OVERLAP_TOP_N } from "./config";
import { primaryArtist } from "./normalize";
import type { SeedCandidates, Strategy } from "./types";

function artistSet(list: SeedCandidates): Set<string> {
  return new Set(list.similar.slice(0, OVERLAP_TOP_N).map((recording) => primaryArtist(recording.artist)));
}

function overlapStats(a: SeedCandidates, b: SeedCandidates): { shared: number; coefficient: number } {
  const setA = artistSet(a);
  const setB = artistSet(b);
  if (setA.size === 0 || setB.size === 0) return { shared: 0, coefficient: 0 };
  let shared = 0;
  for (const artist of setA) if (setB.has(artist)) shared++;
  return { shared, coefficient: shared / Math.min(setA.size, setB.size) };
}

/** Overlap coefficient of the artists in two seeds' similar lists: |A ∩ B| / min(|A|, |B|). */
export function artistOverlap(a: SeedCandidates, b: SeedCandidates): number {
  return overlapStats(a, b).coefficient;
}

/**
 * Two seeds are linked when their listeners overlap: their similar lists share enough artists
 * (a minimum count as well as a ratio, so a short fallback list can't link on one or two big names),
 * or one seed's artist shows up in the other's list (e.g. Kendrick Lamar in "Flashing Lights"').
 */
export function areLinked(a: SeedCandidates, b: SeedCandidates, threshold = LINK_THRESHOLD): boolean {
  const { shared, coefficient } = overlapStats(a, b);
  if (shared >= MIN_SHARED_ARTISTS && coefficient >= threshold) return true;
  return artistSet(a).has(primaryArtist(b.seed.artist)) || artistSet(b).has(primaryArtist(a.seed.artist));
}

/**
 * Groups seeds that are linked (directly or through another seed).
 * Seeds without any candidates are left out. Groups are ordered largest first, then by seed order.
 */
export function groupSeeds(lists: SeedCandidates[], threshold = LINK_THRESHOLD): number[][] {
  const usable = lists.map((list, index) => ({ list, index })).filter(({ list }) => list.similar.length > 0);
  const parent = new Map<number, number>(usable.map(({ index }) => [index, index]));
  const find = (i: number): number => {
    const p = parent.get(i)!;
    if (p === i) return i;
    const root = find(p);
    parent.set(i, root);
    return root;
  };

  for (let i = 0; i < usable.length; i++) {
    for (let j = i + 1; j < usable.length; j++) {
      if (areLinked(usable[i].list, usable[j].list, threshold)) parent.set(find(usable[i].index), find(usable[j].index));
    }
  }

  const groups = new Map<number, number[]>();
  for (const { index } of usable) {
    const root = find(index);
    groups.set(root, [...(groups.get(root) ?? []), index]);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length || a[0] - b[0]);
}

/** Picks the strategy from the seed groups. */
export function chooseStrategy(groups: number[][]): Strategy {
  if (groups.length <= 1) return "intersection";
  if (groups.length === 2 && groups[0].length === 2) return "blend";
  return "round-robin";
}

/** Splits `length` slots between groups in proportion to their size (largest-remainder rounding). */
export function slotQuotas(groupSizes: number[], length: number): number[] {
  const total = groupSizes.reduce((sum, size) => sum + size, 0);
  if (total === 0) return groupSizes.map(() => 0);
  const exact = groupSizes.map((size) => (size / total) * length);
  const quotas = exact.map(Math.floor);
  let remaining = length - quotas.reduce((sum, q) => sum + q, 0);
  const byRemainder = exact.map((value, index) => ({ index, remainder: value - Math.floor(value) }));
  byRemainder.sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of byRemainder) {
    if (remaining-- <= 0) break;
    quotas[index]++;
  }
  return quotas;
}

/** One sentence for the listener explaining how their seeds were combined. */
export function describeStrategy(strategy: Strategy, groups: number[][], titles: string[]): string {
  const quote = (index: number) => `“${titles[index]}”`;
  switch (strategy) {
    case "intersection":
      return groups[0]?.length > 1
        ? "Your songs share a lot of listeners, so we put the songs they have in common first."
        : "We built this from the one song we had listening data for.";
    case "blend": {
      const [pair, [outlier]] = groups;
      return `${quote(outlier)} has a different crowd from ${quote(pair[0])} and ${quote(pair[1])}, so it gets about a third of the playlist and the other two share the rest.`;
    }
    case "round-robin":
      return groups.length === 3
        ? "These three songs have different crowds, so each one gets its own third of the playlist."
        : "These songs have different crowds, so each one gets an equal share of the playlist.";
  }
}
