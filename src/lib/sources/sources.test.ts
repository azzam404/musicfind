import { afterEach, describe, expect, it, vi } from "vitest";
import deezerArtistRelated from "./__fixtures__/deezer-artist-related.json";
import deezerArtistTop from "./__fixtures__/deezer-artist-top.json";
import deezerSearchArtist from "./__fixtures__/deezer-search-artist.json";
import listenbrainzSimilarArtists from "./__fixtures__/listenbrainz-similar-artists.json";
import deezerSearch from "./__fixtures__/deezer-search.json";
import deezerTrack from "./__fixtures__/deezer-track-isrc.json";
import listenbrainzSimilar from "./__fixtures__/listenbrainz-similar.json";
import listenbrainzSimilarWithNulls from "./__fixtures__/listenbrainz-similar-with-nulls.json";
import musicbrainzIsrc from "./__fixtures__/musicbrainz-isrc.json";
import { artistTopTracks, findArtist, findTrack, getTrack, relatedArtists, searchTracks } from "./deezer";
import { similarArtists, similarRecordings } from "./listenbrainz";
import { recordingsByIsrc } from "./musicbrainz";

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

  it("picks the most played copy when a song is on several releases", async () => {
    const copy = (id: number, rank: number, album: string) => ({
      id,
      title: "Lose Yourself",
      rank,
      artist: { id: 13, name: "Eminem" },
      album: { title: album },
    });
    respondWith({ data: [copy(1, 210_000, "Mixtape"), copy(2, 940_000, "8 Mile"), copy(3, 400_000, "Hits")] });
    await expect(findTrack("Eminem", "Lose Yourself")).resolves.toMatchObject({ deezerId: 2, album: "8 Mile", rank: 940_000 });
  });

  it("returns undefined when no result matches", async () => {
    respondWith(deezerSearch);
    await expect(findTrack("Radiohead", "Reckoner")).resolves.toBeUndefined();
  });

  it("finds an artist id by name", async () => {
    respondWith(deezerSearchArtist);
    await expect(findArtist("Car Seat Headrest")).resolves.toBe(7020467);
    await expect(findArtist("Someone Else")).resolves.toBeUndefined();
  });

  it("searches artists by plain name, not Deezer's unreliable field search", async () => {
    respondWith(deezerSearchArtist);
    await findArtist("Car Seat Headrest");
    const url = vi.mocked(fetch).mock.calls[0][0] as string;
    expect(decodeURIComponent(url)).toContain("search/artist?q=Car Seat Headrest&");
  });

  it("lists related artists", async () => {
    respondWith(deezerArtistRelated);
    const related = await relatedArtists(8988008, 10);
    expect(related[0]).toEqual({ id: 9674470, name: "Slaughter Beach, Dog" });
  });

  it("lists an artist's top tracks with previews", async () => {
    respondWith(deezerArtistTop);
    const top = await artistTopTracks(7020467, 3);
    expect(top).toHaveLength(3);
    expect(top[0]).toMatchObject({ artist: "Car Seat Headrest", artistId: 7020467, previewUrl: expect.stringMatching(/^https:/) });
  });

  it("treats Deezer's 200-with-error responses as failures", async () => {
    respondWith({ error: { type: "Exception", message: "Quota limit exceeded", code: 4 } });
    await expect(searchTracks("x")).rejects.toThrow(/Quota limit exceeded/);
  });
});

describe("musicbrainz", () => {
  it("resolves an ISRC to recording and artist MBIDs", async () => {
    respondWith(musicbrainzIsrc);
    await expect(recordingsByIsrc("GBSTK0700004", "Weird Fishes/Arpeggi")).resolves.toEqual([
      { recordingMbid: "f74b48a6-5a60-4b5a-864d-3ecb7e983c31", artistMbids: ["a74b1b7f-71a5-4011-9441-d0b5e4122711"] },
    ]);
  });

  it("returns every recording for a shared ISRC, title matches first", async () => {
    respondWith({
      isrc: "USUM71703084",
      recordings: [
        { id: "other", title: "PRIDE. (Clean)", "artist-credit": [{ artist: { id: "a1", name: "Kendrick Lamar" } }] },
        { id: "b80acf30", title: "PRIDE.", "artist-credit": [{ artist: { id: "a1", name: "Kendrick Lamar" } }] },
        { id: "11ed671b", title: "PRIDE.", "artist-credit": [{ artist: { id: "a1", name: "Kendrick Lamar" } }] },
      ],
    });
    const recordings = await recordingsByIsrc("USUM71703084", "PRIDE.");
    expect(recordings.map((r) => r.recordingMbid)).toEqual(["b80acf30", "11ed671b", "other"]);
  });

  it("returns no recordings for an unknown ISRC", async () => {
    respondWith({ error: "Not Found" }, 404);
    await expect(recordingsByIsrc("XX0000000000", "Nothing")).resolves.toEqual([]);
  });
});

describe("listenbrainz", () => {
  it("returns similar artists best first", async () => {
    // Recorded for Pinegrove.
    respondWith(listenbrainzSimilarArtists);
    const artists = await similarArtists("871fe26f-544d-4275-a5dd-af5442d15b92");
    expect(artists.slice(0, 3).map((a) => a.name)).toEqual(["Car Seat Headrest", "Mitski", "Big Thief"]);
    expect(artists.some((a) => a.mbid === "871fe26f-544d-4275-a5dd-af5442d15b92")).toBe(false);
  });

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
