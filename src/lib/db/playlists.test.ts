import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Playlist } from "@/lib/reco/types";
import { loadPlaylist, PLAYLIST_ID_PATTERN, playlistId, savePlaylist, toStored } from "./playlists";

const links = { spotify: "s", appleMusic: "a", youtubeMusic: "y" };

function makePlaylist(overrides: Partial<Playlist> = {}): Playlist {
  return {
    seeds: [1, 2, 3].map((id) => ({ deezerId: id, title: `Seed ${id}`, artist: `Artist ${id}`, recordingMbids: [] })),
    strategy: "blend",
    depth: "balanced",
    strategyNote: "A note.",
    tracks: [
      { position: 1, title: "One", artist: "X", deezerId: 10, previewUrl: "https://cdn/expiring.mp3", because: ["Seed 1"], links },
      { position: 2, title: "Two", artist: "Y", because: ["Seed 2"], links },
    ],
    notes: [],
    ...overrides,
  };
}

describe("playlistId", () => {
  it("is a short url-safe id", () => {
    expect(playlistId(makePlaylist())).toMatch(PLAYLIST_ID_PATTERN);
  });

  it("is the same for the same content, ignoring previews", () => {
    const a = makePlaylist();
    const b = makePlaylist();
    b.tracks[0].previewUrl = "https://cdn/another-signature.mp3";
    expect(playlistId(a)).toBe(playlistId(b));
  });

  it("changes when the tracks or their order change", () => {
    const base = makePlaylist();
    const reordered = makePlaylist({ tracks: [...base.tracks].reverse() });
    expect(playlistId(reordered)).not.toBe(playlistId(base));
  });
});

describe("toStored", () => {
  it("drops the expiring preview URLs and keeps the Deezer id", () => {
    const stored = toStored(makePlaylist());
    expect(stored.tracks[0]).not.toHaveProperty("previewUrl");
    expect(stored.tracks[0].deezerId).toBe(10);
  });
});

// Runs against a real Postgres when TEST_DATABASE_URL is set (a throwaway database: the table is reset).
const testUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testUrl)("savePlaylist / loadPlaylist (Postgres)", () => {
  const db = postgres(testUrl ?? "postgres://unused", { max: 1, onnotice: () => {} });

  beforeAll(async () => {
    await db`drop table if exists playlists`;
    await db.unsafe(readFileSync(join(process.cwd(), "db/migrations/0001_playlists.sql"), "utf8"));
  });
  afterAll(() => db.end());

  it("round-trips a playlist without previews", async () => {
    const playlist = makePlaylist();
    const id = await savePlaylist(db, playlist);
    expect(await loadPlaylist(db, id)).toEqual(toStored(playlist));
  });

  it("saving the same playlist twice keeps one row", async () => {
    const playlist = makePlaylist({ strategyNote: "Twice." });
    await savePlaylist(db, playlist);
    await savePlaylist(db, playlist);
    const [{ count }] = await db`select count(*)::int as count from playlists where id = ${playlistId(playlist)}`;
    expect(count).toBe(1);
  });

  it("returns undefined for unknown or malformed ids", async () => {
    expect(await loadPlaylist(db, "AAAAAAAAAAAA")).toBeUndefined();
    expect(await loadPlaylist(db, "'; drop table playlists; --")).toBeUndefined();
  });
});
