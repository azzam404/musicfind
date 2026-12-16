import { afterEach, describe, expect, it, vi } from "vitest";
import type { Playlist } from "@/lib/reco/types";
import { sharePlaylist, withFreshPreviews } from "./stored-playlist";

const links = { spotify: "s", appleMusic: "a", youtubeMusic: "y" };
const playlist: Playlist = {
  seeds: [],
  strategy: "intersection",
  depth: "balanced",
  strategyNote: "",
  tracks: [
    { position: 1, title: "One", artist: "X", deezerId: 10, because: [], links },
    { position: 2, title: "Two", artist: "Y", deezerId: 20, because: [], links },
    { position: 3, title: "Three", artist: "Z", because: [], links },
  ],
  notes: [],
};

const summary = (deezerId: number) => ({
  deezerId,
  title: "t",
  artist: "a",
  artistId: 1,
  previewUrl: `https://cdn/fresh-${deezerId}.mp3`,
});

afterEach(() => vi.unstubAllEnvs());

describe("withFreshPreviews", () => {
  it("fetches a fresh preview for every track with a Deezer id", async () => {
    const getTrack = vi.fn(async (id: number) => summary(id));
    const result = await withFreshPreviews(playlist, { getTrack });
    expect(result.tracks.map((t) => t.previewUrl)).toEqual(["https://cdn/fresh-10.mp3", "https://cdn/fresh-20.mp3", undefined]);
    expect(getTrack).toHaveBeenCalledTimes(2);
  });

  it("keeps a track without a preview when its lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const getTrack = vi.fn(async (id: number) => {
      if (id === 10) throw new Error("deezer down");
      return summary(id);
    });
    const result = await withFreshPreviews(playlist, { getTrack });
    expect(result.tracks[0].previewUrl).toBeUndefined();
    expect(result.tracks[1].previewUrl).toBe("https://cdn/fresh-20.mp3");
  });
});

describe("sharePlaylist", () => {
  it("returns no id when no database is configured", async () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(await sharePlaylist(playlist)).toBeUndefined();
  });
});
