import { afterEach, describe, expect, it, vi } from "vitest";
import deezerSearch from "./__fixtures__/deezer-search.json";
import deezerTrack from "./__fixtures__/deezer-track-isrc.json";
import listenbrainzSimilar from "./__fixtures__/listenbrainz-similar.json";
import listenbrainzSimilarWithNulls from "./__fixtures__/listenbrainz-similar-with-nulls.json";
import musicbrainzIsrc from "./__fixtures__/musicbrainz-isrc.json";
import { findTrack, getTrack, searchTracks } from "./deezer";
import { similarRecordings } from "./listenbrainz";
import { recordingByIsrc } from "./musicbrainz";

// Recorded live on 2026-12-15. Tests never hit the network.
const respondWith = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(JSON.stringify(body), { status })));

afterEach(() => vi.unstubAllGlobals());

describe("deezer", () => {
  it("maps search results to track summaries", async () => {
    respondWith(deezerSearch);
    const [first] = await searchTracks("weird fishes radiohead");
    expect(first).toMatchObject({ title: "Weird Fishes / Arpeggi", artist: "Radiohead", isrc: expect.any(String) });
    expect(first.previewUrl).toMatch(/^https:\/\//);
    expect(first.artworkUrl).toMatch(/^https:\/\//);
  });

  it("maps a single track", async () => {
    respondWith(deezerTrack);
    await expect(getTrack(138546809)).resolves.toMatchObject({ deezerId: 138546809, artist: "Radiohead", isrc: "GBSTK0700004" });
  });

  it("finds a track by artist and title from another source", async () => {
    respondWith(deezerSearch);
    await expect(findTrack("Radiohead", "Weird Fishes/Arpeggi")).resolves.toMatchObject({ artist: "Radiohead" });
  });

  it("falls back to a plain search when the field search finds nothing", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [], total: 0 })))
      .mockResolvedValueOnce(new Response(JSON.stringify(deezerSearch)));
    vi.stubGlobal("fetch", fetchMock);
    await expect(findTrack("Radiohead", "Weird Fishes/Arpeggi")).resolves.toMatchObject({ artist: "Radiohead" });
    expect(decodeURIComponent(fetchMock.mock.calls[1][0])).toContain("q=Radiohead Weird Fishes/Arpeggi");
  });

  it("returns undefined when no result matches", async () => {
    respondWith(deezerSearch);
    await expect(findTrack("Radiohead", "Reckoner")).resolves.toBeUndefined();
  });

  it("treats Deezer's 200-with-error responses as failures", async () => {
    respondWith({ error: { type: "Exception", message: "Quota limit exceeded", code: 4 } });
    await expect(searchTracks("x")).rejects.toThrow(/Quota limit exceeded/);
  });
});

describe("musicbrainz", () => {
  it("resolves an ISRC to recording and artist MBIDs", async () => {
    respondWith(musicbrainzIsrc);
    await expect(recordingByIsrc("GBSTK0700004", "Weird Fishes/Arpeggi")).resolves.toEqual({
      recordingMbid: "f74b48a6-5a60-4b5a-864d-3ecb7e983c31",
      artistMbids: ["a74b1b7f-71a5-4011-9441-d0b5e4122711"],
    });
  });

  it("returns undefined for an unknown ISRC", async () => {
    respondWith({ error: "Not Found" }, 404);
    await expect(recordingByIsrc("XX0000000000", "Nothing")).resolves.toBeUndefined();
  });
});

describe("listenbrainz", () => {
  it("skips rows with null fields instead of rejecting the whole list", async () => {
    // Recorded for Kendrick Lamar "PRIDE.": 91 rows, one of them entirely null.
    respondWith(listenbrainzSimilarWithNulls);
    const similar = await similarRecordings("11ed671b-b2ec-4756-932c-a205e38147f0");
    expect(similar.length).toBe(listenbrainzSimilarWithNulls.length - 1);
    expect(similar.every((r) => r.mbid && r.title && r.artist)).toBe(true);
  });

  it("returns similar recordings best first, without the seed itself", async () => {
    respondWith(listenbrainzSimilar);
    const similar = await similarRecordings("f74b48a6-5a60-4b5a-864d-3ecb7e983c31");
    expect(similar.length).toBeGreaterThan(50);
    expect(similar[0]).toMatchObject({ artist: "Pixies", title: "Where Is My Mind?" });
    expect(similar.every((r, i) => i === 0 || similar[i - 1].score >= r.score)).toBe(true);
    expect(similar.some((r) => r.mbid === "f74b48a6-5a60-4b5a-864d-3ecb7e983c31")).toBe(false);
  });
});
