import { describe, expect, it } from "vitest";
import { trackKey } from "./normalize";
import { selectTracks } from "./select";
import type { RankedCandidate, SeedTrack } from "./types";

const candidate = (artist: string, title: string): RankedCandidate => ({
  key: trackKey(artist, title),
  artist,
  title,
  rrf: 0,
  seedIds: [1],
});

const seeds: SeedTrack[] = [{ deezerId: 1, artist: "Radiohead", title: "Weird Fishes/Arpeggi" }];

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
