import { describe, expect, it } from "vitest";
import { RRF_K } from "./config";
import { fuseCandidates } from "./fuse";
import type { SeedCandidates, SeedTrack, SimilarRecording } from "./types";

const seed = (deezerId: number): SeedTrack => ({ deezerId, title: `Seed ${deezerId}`, artist: `Seed Artist ${deezerId}`, recordingMbids: [] });
const rec = (artist: string, title: string, mbid?: string): SimilarRecording => ({ artist, title, mbid, score: 1 });

describe("fuseCandidates", () => {
  it("ranks songs shared by more seeds first", () => {
    const lists: SeedCandidates[] = [
      { seed: seed(1), similar: [rec("A", "Solo hit"), rec("B", "Shared")] },
      { seed: seed(2), similar: [rec("C", "Other"), rec("B", "Shared")] },
    ];
    const fused = fuseCandidates(lists);
    expect(fused[0]).toMatchObject({ title: "Shared", seedIds: [1, 2] });
  });

  it("orders single-seed songs by reciprocal rank fusion", () => {
    const lists: SeedCandidates[] = [
      { seed: seed(1), similar: [rec("A", "First"), rec("A2", "Second")] },
      { seed: seed(2), similar: [rec("C", "Also first")] },
    ];
    const fused = fuseCandidates(lists);
    expect(fused.map((c) => c.title)).toEqual(["First", "Also first", "Second"]);
    expect(fused[0].rrf).toBeCloseTo(1 / (RRF_K + 1));
  });

  it("merges versions of the same song and keeps the first mbid", () => {
    const lists: SeedCandidates[] = [
      { seed: seed(1), similar: [rec("Pink Floyd", "Wish You Were Here", "mbid-1")] },
      { seed: seed(2), similar: [rec("Pink Floyd", "Wish You Were Here (2011 Remaster)", "mbid-2")] },
    ];
    const fused = fuseCandidates(lists);
    expect(fused).toHaveLength(1);
    expect(fused[0]).toMatchObject({ mbid: "mbid-1", seedIds: [1, 2] });
    expect(fused[0].rrf).toBeCloseTo(2 / (RRF_K + 1));
  });

  it("counts a song once per seed even if a list repeats it", () => {
    const lists: SeedCandidates[] = [{ seed: seed(1), similar: [rec("A", "Song"), rec("A", "Song - Live")] }];
    const fused = fuseCandidates(lists);
    expect(fused[0].seedIds).toEqual([1]);
    expect(fused[0].rrf).toBeCloseTo(1 / (RRF_K + 1));
  });

  it("returns an empty list when no seed has data", () => {
    expect(fuseCandidates([{ seed: seed(1), similar: [] }])).toEqual([]);
  });
});
