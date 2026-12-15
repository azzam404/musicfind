import { describe, expect, it } from "vitest";
import { trackKey } from "./normalize";
import { selectInterleaved, selectTracks } from "./select";
import type { RankedCandidate, SeedTrack } from "./types";

const candidate = (artist: string, title: string): RankedCandidate => ({
  key: trackKey(artist, title),
  artist,
  title,
  rrf: 0,
  seedIds: [1],
});

const seeds: SeedTrack[] = [{ deezerId: 1, artist: "Radiohead", title: "Weird Fishes/Arpeggi", recordingMbids: [] }];

const queueOf = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => candidate(`${prefix} ${i}`, `${prefix} song ${i}`));

describe("selectInterleaved", () => {
  it("interleaves queues in proportion to their quotas", () => {
    const picked = selectInterleaved(
      [
        { candidates: queueOf("pair", 30), quota: 2 },
        { candidates: queueOf("solo", 30), quota: 1 },
      ],
      seeds,
      { length: 6 },
    );
    expect(picked.map((c) => c.artist.split(" ")[0])).toEqual(["pair", "solo", "pair", "pair", "solo", "pair"]);
  });

  it("hits the quotas exactly when every queue has enough", () => {
    const picked = selectInterleaved(
      [
        { candidates: queueOf("a", 30), quota: 17 },
        { candidates: queueOf("b", 30), quota: 8 },
      ],
      seeds,
      { length: 25 },
    );
    expect(picked.filter((c) => c.artist.startsWith("a"))).toHaveLength(17);
    expect(picked.filter((c) => c.artist.startsWith("b"))).toHaveLength(8);
  });

  it("lets other queues fill in when one runs dry", () => {
    const picked = selectInterleaved(
      [
        { candidates: queueOf("a", 3), quota: 9 },
        { candidates: queueOf("b", 30), quota: 8 },
        { candidates: queueOf("c", 30), quota: 8 },
      ],
      seeds,
      { length: 25 },
    );
    expect(picked).toHaveLength(25);
    expect(picked.filter((c) => c.artist.startsWith("a"))).toHaveLength(3);
  });

  it("never repeats a song that two queues share", () => {
    const shared = candidate("Low", "Lullaby");
    const picked = selectInterleaved(
      [
        { candidates: [shared, candidate("Low", "Words")], quota: 1 },
        { candidates: [shared, candidate("Ride", "Vapour Trail")], quota: 1 },
      ],
      seeds,
      { length: 4 },
    );
    expect(picked.map((c) => c.title)).toEqual(["Lullaby", "Vapour Trail", "Words"]);
  });

  it("applies artist caps across queues", () => {
    const picked = selectInterleaved(
      [
        { candidates: [candidate("Low", "A"), candidate("Low", "B")], quota: 1 },
        { candidates: [candidate("Low", "C"), candidate("Ride", "D")], quota: 1 },
      ],
      seeds,
      { length: 4, maxPerArtist: 2 },
    );
    // Low hits its cap with A and C, so B is skipped.
    expect(picked.map((c) => c.title)).toEqual(["A", "C", "D"]);
  });
});

describe("selectTracks", () => {
  it("drops the seed songs, including other versions of them", () => {
    const picked = selectTracks([candidate("Radiohead", "Weird Fishes / Arpeggi - Live"), candidate("Pixies", "Gigantic")], seeds);
    expect(picked.map((c) => c.title)).toEqual(["Gigantic"]);
  });

  it("caps tracks per artist", () => {
    const list = [candidate("Pixies", "A"), candidate("Pixies", "B"), candidate("Pixies", "C"), candidate("Low", "D")];
    const picked = selectTracks(list, seeds, { maxPerArtist: 2 });
    expect(picked.map((c) => c.title)).toEqual(["A", "B", "D"]);
  });

  it("applies the tighter cap to the seeds' own artists", () => {
    const list = [candidate("Radiohead", "Reckoner"), candidate("Radiohead", "Nude"), candidate("Low", "D")];
    const picked = selectTracks(list, seeds, { maxPerSeedArtist: 1 });
    expect(picked.map((c) => c.title)).toEqual(["Reckoner", "D"]);
  });

  it("stops at the requested length", () => {
    const list = Array.from({ length: 40 }, (_, i) => candidate(`Artist ${i}`, `Song ${i}`));
    expect(selectTracks(list, seeds, { length: 25 })).toHaveLength(25);
  });

  it("returns fewer tracks when there are not enough candidates", () => {
    expect(selectTracks([candidate("Low", "Lullaby")], seeds, { length: 25 })).toHaveLength(1);
  });
});
