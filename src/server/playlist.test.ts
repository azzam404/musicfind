import { describe, expect, it, vi } from "vitest";
import type { SimilarRecording } from "@/lib/reco/types";
import { buildPlaylist, type PlaylistDeps } from "./playlist";

const rec = (artist: string, title: string): SimilarRecording => ({ artist, title, score: 1 });
const many = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => rec(`${prefix} Artist ${i}`, `${prefix} Song ${i}`));

const seedTracks = {
  1: { deezerId: 1, title: "Seed One", artist: "Band A", isrc: "ISRC1" },
  2: { deezerId: 2, title: "Seed Two", artist: "Band B", isrc: "ISRC2" },
  3: { deezerId: 3, title: "Seed Three", artist: "Band C" },
} as const;

function fakeDeps(overrides: Partial<PlaylistDeps> = {}): PlaylistDeps {
  return {
    getTrack: vi.fn(async (id: number) => seedTracks[id as 1 | 2 | 3]),
    recordingByIsrc: vi.fn(async (isrc: string) => ({ recordingMbid: `mbid-${isrc}`, artistMbids: [] })),
    searchRecording: vi.fn(async (_artist: string, title: string) => ({ recordingMbid: `mbid-${title}`, artistMbids: [] })),
    similarRecordings: vi.fn(async (mbid: string) => [rec("Shared", "Everyone Likes This"), ...many(mbid, 30)]),
    findTrack: vi.fn(async (artist: string, title: string) => ({
      deezerId: 99,
      artist,
      title,
      previewUrl: "https://preview.test/x.mp3",
      artworkUrl: "https://img.test/x.jpg",
      deezerUrl: "https://www.deezer.com/track/99",
    })),
    ...overrides,
  };
}

describe("buildPlaylist", () => {
  it("builds a 25-track playlist with the shared song first", async () => {
    const playlist = await buildPlaylist([1, 2, 3], fakeDeps());
    expect(playlist.tracks).toHaveLength(25);
    expect(playlist.tracks[0]).toMatchObject({
      position: 1,
      title: "Everyone Likes This",
      because: ["Seed One", "Seed Two", "Seed Three"],
      previewUrl: "https://preview.test/x.mp3",
    });
    expect(playlist.tracks.map((t) => t.position)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(playlist.strategy).toBe("intersection");
    expect(playlist.notes).toEqual([]);
  });

  it("uses the ISRC when there is one and falls back to search otherwise", async () => {
    const deps = fakeDeps();
    await buildPlaylist([1, 2, 3], deps);
    expect(deps.recordingByIsrc).toHaveBeenCalledTimes(2);
    expect(deps.searchRecording).toHaveBeenCalledWith("Band C", "Seed Three");
  });

  it("notes a seed it could not match and builds from the others", async () => {
    const deps = fakeDeps({ searchRecording: vi.fn(async () => undefined) });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.notes).toEqual([expect.stringContaining("Seed Three")]);
    expect(playlist.tracks[0].because).toEqual(["Seed One", "Seed Two"]);
  });

  it("notes a seed with little listening data", async () => {
    const deps = fakeDeps({
      similarRecordings: vi.fn(async (mbid: string) => (mbid === "mbid-ISRC1" ? many("tiny", 3) : many(mbid, 30))),
    });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.notes).toEqual([expect.stringContaining("Seed One")]);
  });

  it("builds from the other seeds when one seed's similarity lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = fakeDeps({
      similarRecordings: vi.fn(async (mbid: string) => {
        if (mbid === "mbid-Seed Three") throw new Error("listenbrainz: unexpected response shape");
        return [rec("Shared", "Everyone Likes This"), ...many(mbid, 30)];
      }),
    });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.tracks).toHaveLength(25);
    expect(playlist.tracks[0].because).toEqual(["Seed One", "Seed Two"]);
    expect(playlist.notes).toEqual([expect.stringContaining("Seed Three")]);
    vi.restoreAllMocks();
  });

  it("fails when every seed's similarity lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = fakeDeps({ similarRecordings: vi.fn().mockRejectedValue(new Error("listenbrainz down")) });
    await expect(buildPlaylist([1, 2, 3], deps)).rejects.toThrow("listenbrainz down");
    vi.restoreAllMocks();
  });

  it("keeps a track without preview when Deezer lookup fails", async () => {
    const deps = fakeDeps({ findTrack: vi.fn().mockRejectedValue(new Error("deezer down")) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.tracks).toHaveLength(25);
    expect(playlist.tracks[0].previewUrl).toBeUndefined();
    expect(playlist.tracks[0].links.spotify).toContain("open.spotify.com");
    vi.restoreAllMocks();
  });
});
