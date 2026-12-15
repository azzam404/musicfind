import { describe, expect, it } from "vitest";
import { normalizeTitle, primaryArtist, trackKey } from "./normalize";

describe("normalizeTitle", () => {
  it.each([
    ["Wish You Were Here (Remastered 2011)", "wish you were here"],
    ["Wish You Were Here - 2011 Remaster", "wish you were here"],
    ["Someday - Live", "someday"],
    ["Song [feat. Someone]", "song"],
    ["Song feat. Someone", "song"],
    ["Weird Fishes/Arpeggi", "weird fishes arpeggi"],
    ["Café Señorita", "cafe senorita"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeTitle(input)).toBe(expected);
  });

  it("keeps parentheticals that are part of the real title", () => {
    expect(normalizeTitle("Neighborhood #1 (Tunnels)")).toBe("neighborhood 1 tunnels");
  });

  it("keeps a dash suffix that is not a version marker", () => {
    expect(normalizeTitle("Part 1 - The Beginning")).toBe("part 1 the beginning");
  });
});

describe("primaryArtist", () => {
  it.each([
    ["The Smiths", "smiths"],
    ["Simon & Garfunkel", "simon"],
    ["Daft Punk feat. Pharrell Williams", "daft punk"],
    ["Tyler, The Creator", "tyler"],
    ["Florence + the Machine", "florence the machine"],
    ["Jamie xx", "jamie xx"],
    ["Sigur Rós", "sigur ros"],
  ])("%s → %s", (input, expected) => {
    expect(primaryArtist(input)).toBe(expected);
  });
});

describe("trackKey", () => {
  it("matches different versions of the same song", () => {
    expect(trackKey("Pink Floyd", "Wish You Were Here (2011 Remaster)")).toBe(trackKey("pink floyd", "Wish You Were Here"));
  });

  it("separates different songs by the same artist", () => {
    expect(trackKey("Radiohead", "Reckoner")).not.toBe(trackKey("Radiohead", "Nude"));
  });
});
