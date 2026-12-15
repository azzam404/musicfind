import { describe, expect, it } from "vitest";
import { areLinked, artistOverlap, chooseStrategy, describeStrategy, groupSeeds, slotQuotas } from "./strategy";
import type { SeedCandidates } from "./types";

const list = (seedArtist: string, artists: string[]): SeedCandidates => ({
  seed: { deezerId: 0, title: `${seedArtist} song`, artist: seedArtist, recordingMbids: [] },
  similar: artists.map((artist, i) => ({ artist, title: `Song ${i}`, score: 1 })),
});

const indie = ["Pixies", "The Smiths", "Arcade Fire", "Low", "Mazzy Star", "Slowdive", "My Bloody Valentine", "Interpol"];
const indie2 = ["The Smiths", "Joy Division", "Cocteau Twins", "Mazzy Star", "Low", "Beach House", "Galaxie 500", "Ride"];
const rap = ["Frank Ocean", "Tyler, The Creator", "Childish Gambino", "J. Cole", "Drake", "Kid Cudi", "Vince Staples", "MF DOOM"];
const emo = ["Car Seat Headrest", "Mitski", "Big Thief", "Phoebe Bridgers", "Modern Baseball", "Hop Along", "Snail Mail", "Lucy Dacus"];

describe("artistOverlap", () => {
  it("measures shared artists relative to the smaller list", () => {
    expect(artistOverlap(list("A", indie), list("B", indie2))).toBeCloseTo(3 / 8);
    expect(artistOverlap(list("A", indie), list("B", rap))).toBe(0);
  });

  it("treats versions of an artist credit as the same artist", () => {
    expect(artistOverlap(list("A", ["Tyler, The Creator feat. Kali Uchis"]), list("B", ["Tyler, The Creator"]))).toBe(1);
  });

  it("is zero when a list is empty", () => {
    expect(artistOverlap(list("A", []), list("B", rap))).toBe(0);
  });
});

describe("areLinked", () => {
  it("links seeds whose crowds overlap", () => {
    expect(areLinked(list("Radiohead", indie), list("Slowdive", indie2))).toBe(true);
  });

  it("links seeds when one seed's artist appears in the other's list", () => {
    expect(areLinked(list("Kanye West", ["Kendrick Lamar", "MGMT"]), list("Kendrick Lamar", rap))).toBe(true);
  });

  it("does not link a short fallback list on a couple of big names", () => {
    // Regression: Pinegrove's 12-artist fallback shared Radiohead and MGMT with "Flashing Lights" (2/12 ≈ 0.17).
    const fallback = list("Pinegrove", [...emo, "Radiohead", "MGMT", "Japanese Breakfast", "Joyce Manor"]);
    const flashing = list("Kanye West", [...rap, "Radiohead", "MGMT", "Daft Punk", "OutKast"]);
    expect(artistOverlap(fallback, flashing)).toBeGreaterThan(0.1);
    expect(areLinked(fallback, flashing)).toBe(false);
  });

  it("does not link unrelated seeds", () => {
    expect(areLinked(list("Pinegrove", emo), list("Kanye West", rap))).toBe(false);
  });
});

describe("groupSeeds and chooseStrategy", () => {
  it("cohesive seeds form one group → intersection", () => {
    const groups = groupSeeds([list("A", indie), list("B", indie2), list("C", indie)]);
    expect(groups).toEqual([[0, 1, 2]]);
    expect(chooseStrategy(groups)).toBe("intersection");
  });

  it("links transitively through a middle seed", () => {
    const middle = [...indie.slice(0, 4), ...rap.slice(0, 4)];
    expect(groupSeeds([list("A", indie), list("B", middle), list("C", rap)])).toEqual([[0, 1, 2]]);
  });

  it("a pair plus an outlier → blend, pair first", () => {
    const groups = groupSeeds([list("Pinegrove", emo), list("Kanye West", ["Kendrick Lamar", ...rap]), list("Kendrick Lamar", rap)]);
    expect(groups).toEqual([[1, 2], [0]]);
    expect(chooseStrategy(groups)).toBe("blend");
  });

  it("three unrelated seeds → round-robin", () => {
    const groups = groupSeeds([list("A", indie), list("B", rap), list("C", emo)]);
    expect(groups).toEqual([[0], [1], [2]]);
    expect(chooseStrategy(groups)).toBe("round-robin");
  });

  it("leaves out seeds with no candidates", () => {
    const groups = groupSeeds([list("A", indie), list("B", []), list("C", rap)]);
    expect(groups).toEqual([[0], [2]]);
    expect(chooseStrategy(groups)).toBe("round-robin");
  });
});

describe("slotQuotas", () => {
  it.each([
    [[3], 25, [25]],
    [[2, 1], 25, [17, 8]],
    [[1, 1, 1], 25, [9, 8, 8]],
    [[1, 1], 25, [13, 12]],
    [[], 25, []],
  ])("splits %j of %i → %j", (sizes, length, expected) => {
    const quotas = slotQuotas(sizes, length);
    expect(quotas).toEqual(expected);
    if (sizes.length) expect(quotas.reduce((a, b) => a + b, 0)).toBe(length);
  });
});

describe("describeStrategy", () => {
  it("names the outlier in a blend", () => {
    const note = describeStrategy("blend", [[1, 2], [0]], ["Need 2", "Flashing Lights", "PRIDE."]);
    expect(note).toBe(
      "“Need 2” has a different crowd from “Flashing Lights” and “PRIDE.”, so it gets about a third of the playlist and the other two share the rest.",
    );
  });
});
