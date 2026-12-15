import { describe, expect, it } from "vitest";
import { serviceLinks, trackListText } from "./links";

describe("serviceLinks", () => {
  it("builds encoded search links for each service", () => {
    const links = serviceLinks("Sigur Rós", "Hoppípolla & more");
    expect(links.spotify).toBe("https://open.spotify.com/search/Sigur%20R%C3%B3s%20Hopp%C3%ADpolla%20%26%20more");
    expect(links.appleMusic).toMatch(/^https:\/\/music\.apple\.com\/search\?term=Sigur%20R/);
    expect(links.youtubeMusic).toMatch(/^https:\/\/music\.youtube\.com\/search\?q=Sigur%20R/);
  });
});

describe("trackListText", () => {
  it("formats one 'Artist - Title' line per track", () => {
    expect(
      trackListText([
        { artist: "Pixies", title: "Where Is My Mind?" },
        { artist: "Low", title: "Lullaby" },
      ]),
    ).toBe("Pixies - Where Is My Mind?\nLow - Lullaby");
  });
});
