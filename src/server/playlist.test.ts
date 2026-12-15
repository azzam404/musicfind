import { describe, expect, it, vi } from "vitest";
import type { SimilarRecording } from "@/lib/reco/types";
import { buildPlaylist, type PlaylistDeps } from "./playlist";

const rec = (artist: string, title: string): SimilarRecording => ({ artist, title, score: 1 });
const many = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => rec(`${prefix} Artist ${i}`, `${prefix} Song ${i}`));
const deezerTrack = (deezerId: number, title: string, artist: string, extra: { isrc?: string; artistId?: number } = {}) => ({
  deezerId,
  title,
  artist,
  artistId: extra.artistId ?? deezerId * 100,
  isrc: extra.isrc,
});

const seedTracks: Record<number, ReturnType<typeof deezerTrack>> = {
  1: deezerTrack(1, "Seed One", "Band A", { isrc: "ISRC1" }),
  2: deezerTrack(2, "Seed Two", "Band B", { isrc: "ISRC2" }),
  3: deezerTrack(3, "Seed Three", "Band C"),
};

/** Default: three cohesive seeds that share one song and a pool of common artists. */
function fakeDeps(overrides: Partial<PlaylistDeps> = {}): PlaylistDeps {
  return {
    getTrack: vi.fn(async (id: number) => seedTracks[id]),
    recordingsByIsrc: vi.fn(async (isrc: string) => [{ recordingMbid: `mbid-${isrc}`, artistMbids: [`artist-${isrc}`] }]),
    searchRecording: vi.fn(async (_artist: string, title: string) => ({ recordingMbid: `mbid-${title}`, artistMbids: [] })),
    similarRecordings: vi.fn(async (mbid: string) => [rec("Shared", "Everyone Likes This"), ...many("common", 10), ...many(mbid, 30)]),
    similarArtists: vi.fn(async () => []),
    findArtist: vi.fn(async () => undefined),
    relatedArtists: vi.fn(async () => []),
    artistTopTracks: vi.fn(async () => []),
    findTrack: vi.fn(async (artist: string, title: string) => ({
      ...deezerTrack(99, title, artist),
      previewUrl: "https://preview.test/x.mp3",
      artworkUrl: "https://img.test/x.jpg",
      deezerUrl: "https://www.deezer.com/track/99",
    })),
    ...overrides,
  };
}

const quiet = () => vi.spyOn(console, "error").mockImplementation(() => {});

describe("buildPlaylist", () => {
  it("cohesive seeds: 25 tracks, intersection, shared song first", async () => {
    const playlist = await buildPlaylist([1, 2, 3], fakeDeps());
    expect(playlist.strategy).toBe("intersection");
    expect(playlist.tracks).toHaveLength(25);
    expect(playlist.tracks[0]).toMatchObject({
      position: 1,
      title: "Everyone Likes This",
      because: ["Seed One", "Seed Two", "Seed Three"],
      previewUrl: "https://preview.test/x.mp3",
    });
    expect(playlist.tracks.map((t) => t.position)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(playlist.notes).toEqual([]);
  });

  it("uses the ISRC when there is one and falls back to search otherwise", async () => {
    const deps = fakeDeps();
    await buildPlaylist([1, 2, 3], deps);
    expect(deps.recordingsByIsrc).toHaveBeenCalledTimes(2);
    expect(deps.searchRecording).toHaveBeenCalledWith("Band C", "Seed Three");
  });

  it("tries every recording of a seed and keeps the one with data", async () => {
    const deps = fakeDeps({
      recordingsByIsrc: vi.fn(async (isrc: string) => [
        { recordingMbid: `empty-${isrc}`, artistMbids: [] },
        { recordingMbid: `mbid-${isrc}`, artistMbids: [] },
      ]),
      similarRecordings: vi.fn(async (mbid: string) =>
        mbid.startsWith("empty") ? [] : [rec("Shared", "Everyone Likes This"), ...many("common", 10), ...many(mbid, 30)],
      ),
    });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.tracks[0].because).toEqual(["Seed One", "Seed Two", "Seed Three"]);
    expect(playlist.notes).toEqual([]);
  });

  it("pair plus outlier: blend with about a third for the outlier", async () => {
    const deps = fakeDeps({
      similarRecordings: vi.fn(async (mbid: string) =>
        mbid === "mbid-Seed Three" ? many("indie", 40) : [...many("rap", 15), ...many(mbid, 30)],
      ),
    });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.strategy).toBe("blend");
    expect(playlist.strategyNote).toContain("“Seed Three” has a different crowd");
    const fromOutlier = playlist.tracks.filter((t) => t.because.includes("Seed Three"));
    expect(fromOutlier).toHaveLength(8);
    expect(playlist.tracks).toHaveLength(25);
  });

  it("three unrelated seeds: round-robin, about a third each", async () => {
    const deps = fakeDeps({ similarRecordings: vi.fn(async (mbid: string) => many(mbid, 40)) });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.strategy).toBe("round-robin");
    const counts = ["Seed One", "Seed Two", "Seed Three"].map((t) => playlist.tracks.filter((x) => x.because.includes(t)).length);
    expect(counts).toEqual([9, 8, 8]);
    expect(playlist.tracks.slice(0, 3).map((t) => t.because[0])).toEqual(["Seed One", "Seed Two", "Seed Three"]);
  });

  it("falls back to similar artists' top tracks for a seed without song-level data", async () => {
    const deps = fakeDeps({
      similarRecordings: vi.fn(async (mbid: string) => (mbid === "mbid-ISRC1" ? [] : [...many("rap", 15), ...many(mbid, 30)])),
      similarArtists: vi.fn(async () => [
        { mbid: "x1", name: "Car Seat Headrest", score: 9 },
        { mbid: "x2", name: "Mitski", score: 8 },
        { mbid: "x3", name: "Big Thief", score: 7 },
      ]),
      findArtist: vi.fn(async (name: string) => ({ "Car Seat Headrest": 11, Mitski: 12, "Big Thief": 13 })[name]),
      artistTopTracks: vi.fn(async (id: number) =>
        [1, 2].map((n) => ({ ...deezerTrack(id * 10 + n, `Top ${n} by ${id}`, `Artist ${id}`), previewUrl: `https://p.test/${id}-${n}.mp3` })),
      ),
    });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(deps.similarArtists).toHaveBeenCalledWith("artist-ISRC1");
    expect(playlist.strategy).toBe("blend");
    const fromFallback = playlist.tracks.filter((t) => t.because.includes("Seed One"));
    expect(fromFallback.length).toBeGreaterThan(0);
    // Each artist's best track before anyone's second.
    expect(fromFallback.slice(0, 3).map((t) => t.title)).toEqual(["Top 1 by 11", "Top 1 by 12", "Top 1 by 13"]);
    // Previews came with the fallback tracks, so hydration skipped them.
    expect(fromFallback[0].previewUrl).toBe("https://p.test/11-1.mp3");
    expect(deps.findTrack).not.toHaveBeenCalledWith("Artist 11", expect.anything());
    expect(playlist.notes).toEqual([expect.stringContaining("used artists similar to Band A")]);
  });

  it("uses Deezer related artists when ListenBrainz has no similar artists", async () => {
    const deps = fakeDeps({
      similarRecordings: vi.fn(async (mbid: string) => (mbid === "mbid-ISRC1" ? [] : many(mbid, 30))),
      relatedArtists: vi.fn(async () => [
        { id: 21, name: "Slaughter Beach, Dog" },
        { id: 22, name: "Field Medic" },
        { id: 23, name: "Lomelda" },
      ]),
      artistTopTracks: vi.fn(async (id: number) => [{ ...deezerTrack(id, `Top by ${id}`, `Artist ${id}`), previewUrl: "https://p.test/x.mp3" }]),
    });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(deps.relatedArtists).toHaveBeenCalledWith(100, expect.any(Number));
    expect(playlist.tracks.some((t) => t.title === "Top by 21")).toBe(true);
  });

  it("notes a seed it could not match and builds from the others", async () => {
    const deps = fakeDeps({ searchRecording: vi.fn(async () => undefined) });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.notes).toEqual([expect.stringContaining("Seed Three")]);
    expect(playlist.tracks[0].because).toEqual(["Seed One", "Seed Two"]);
  });

  it("builds from the other seeds when one seed's similarity lookup fails", async () => {
    const spy = quiet();
    const deps = fakeDeps({
      similarRecordings: vi.fn(async (mbid: string) => {
        if (mbid === "mbid-Seed Three") throw new Error("listenbrainz: unexpected response shape");
        return [rec("Shared", "Everyone Likes This"), ...many("common", 10), ...many(mbid, 30)];
      }),
    });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.tracks).toHaveLength(25);
    expect(playlist.tracks[0].because).toEqual(["Seed One", "Seed Two"]);
    expect(playlist.notes).toEqual([expect.stringContaining("Seed Three")]);
    spy.mockRestore();
  });

  it("fails when every seed's lookups fail", async () => {
    const spy = quiet();
    const deps = fakeDeps({ similarRecordings: vi.fn().mockRejectedValue(new Error("listenbrainz down")) });
    await expect(buildPlaylist([1, 2, 3], deps)).rejects.toThrow("listenbrainz down");
    spy.mockRestore();
  });

  it("keeps a track without preview when Deezer lookup fails", async () => {
    const spy = quiet();
    const deps = fakeDeps({ findTrack: vi.fn().mockRejectedValue(new Error("deezer down")) });
    const playlist = await buildPlaylist([1, 2, 3], deps);
    expect(playlist.tracks).toHaveLength(25);
    expect(playlist.tracks[0].previewUrl).toBeUndefined();
    expect(playlist.tracks[0].links.spotify).toContain("open.spotify.com");
    spy.mockRestore();
  });
});
