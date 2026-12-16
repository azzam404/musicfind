import { describe, expect, it } from "vitest";
import { parseDepth } from "./depth";
import { popularityPosition, rerankByPopularity } from "./popularity";
import type { RankedCandidate } from "./types";

const candidate = (key: string, rrf: number, rank?: number, seedIds = [1]): RankedCandidate => ({
  key,
  title: key,
  artist: key,
  rrf,
  seedIds,
  display: rank === undefined ? undefined : { rank },
});

// Close relevance scores, very different popularity (Deezer rank).
const hit = candidate("hit", 0.0164, 900_000);
const mid = candidate("mid", 0.0161, 400_000);
const rare = candidate("rare", 0.0158, 60_000);
const unknown = candidate("unknown", 0.016);
const keys = (list: RankedCandidate[]) => list.map((c) => c.key);

describe("popularityPosition", () => {
  it("spreads known values from −1 to +1 on a log scale and leaves unknowns at 0", () => {
    const [h, m, r, u] = popularityPosition([900_000, 400_000, 60_000, undefined]);
    expect(h).toBe(1);
    expect(r).toBe(-1);
    expect(m).toBeGreaterThan(0);
    expect(m).toBeLessThan(1);
    expect(u).toBe(0);
  });

  it("is neutral when fewer than two values are known", () => {
    expect(popularityPosition([5, undefined])).toEqual([0, 0]);
  });
});

describe("rerankByPopularity", () => {
  const list = [hit, unknown, mid, rare];

  it("deep cuts puts the least-played songs first", () => {
    expect(keys(rerankByPopularity(list, "deep"))).toEqual(["rare", "unknown", "mid", "hit"]);
  });

  it("familiar puts the hits first", () => {
    expect(keys(rerankByPopularity(list, "familiar"))).toEqual(["hit", "mid", "unknown", "rare"]);
  });

  it("balanced leans toward less-played songs when relevance is close", () => {
    expect(keys(rerankByPopularity(list, "balanced"))[0]).toBe("rare");
  });

  it("balanced keeps a top-ranked hit ahead of a far-down rare song; deep doesn't", () => {
    const topHit = candidate("top-hit", 1 / 61, 900_000); // rank 1 for one seed
    const farRare = candidate("far-rare", 1 / 120, 60_000); // rank 60
    expect(keys(rerankByPopularity([farRare, topHit], "balanced"))[0]).toBe("top-hit");
    expect(keys(rerankByPopularity([farRare, topHit], "deep"))[0]).toBe("far-rare");
  });

  it("a song shared by two seeds keeps its edge under balanced but not under deep", () => {
    const shared = candidate("shared", 2 / 62, 900_000, [1, 2]); // rank ~2 for both seeds
    const single = candidate("single", 1 / 70, 60_000);
    expect(keys(rerankByPopularity([single, shared], "balanced"))[0]).toBe("shared");
    expect(keys(rerankByPopularity([single, shared], "deep"))[0]).toBe("single");
  });
});

describe("parseDepth", () => {
  it.each([
    ["deep", "deep"],
    ["familiar", "familiar"],
    [undefined, "balanced"],
    ["loud", "balanced"],
    [["deep"], "balanced"],
  ])("%j → %s", (value, expected) => {
    expect(parseDepth(value as string | string[] | undefined)).toBe(expected);
  });
});
