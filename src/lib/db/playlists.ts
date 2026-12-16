import { createHash } from "node:crypto";
import { z } from "zod";
import type { Playlist } from "@/lib/reco/types";
import type { Db } from "./client";

const linksSchema = z.object({ spotify: z.string(), appleMusic: z.string(), youtubeMusic: z.string() });

const trackSchema = z.object({
  position: z.number(),
  title: z.string(),
  artist: z.string(),
  deezerId: z.number().optional(),
  album: z.string().optional(),
  artworkUrl: z.string().optional(),
  deezerUrl: z.string().optional(),
  because: z.array(z.string()),
  links: linksSchema,
});

const seedSchema = z.object({
  deezerId: z.number(),
  title: z.string(),
  artist: z.string(),
  deezerArtistId: z.number().optional(),
  isrc: z.string().optional(),
  artworkUrl: z.string().optional(),
  recordingMbids: z.array(z.string()),
  artistMbid: z.string().optional(),
});

/** What a stored playlist row holds. Rows are re-checked on read, like any other external input. */
const storedPlaylistSchema = z.object({
  seeds: z.array(seedSchema),
  strategy: z.enum(["intersection", "blend", "round-robin"]),
  // Playlists stored before the setting existed were built without it, which is closest to "balanced".
  depth: z.enum(["familiar", "balanced", "deep"]).default("balanced"),
  strategyNote: z.string(),
  tracks: z.array(trackSchema),
  notes: z.array(z.string()),
});

export const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{12}$/;

/**
 * A playlist's id is a hash of what's in it (seeds, strategy, tracks in order), so saving the
 * same result twice, e.g. on a page reload, gives the same id and one row.
 */
export function playlistId(playlist: Playlist): string {
  const content = JSON.stringify({
    seeds: playlist.seeds.map((seed) => seed.deezerId),
    strategy: playlist.strategy,
    depth: playlist.depth,
    tracks: playlist.tracks.map((track) => [track.artist, track.title]),
  });
  return createHash("sha256").update(content).digest("base64url").slice(0, 12);
}

/** Preview URLs are signed and expire after ~12h, so they're never stored. */
export function toStored(playlist: Playlist): Playlist {
  return {
    ...playlist,
    tracks: playlist.tracks.map((track) => {
      const stored = { ...track };
      delete stored.previewUrl;
      return stored;
    }),
  };
}

/** Stores a playlist (idempotent) and returns its id. */
export async function savePlaylist(db: Db, playlist: Playlist): Promise<string> {
  const id = playlistId(playlist);
  const payload = toStored(playlist);
  await db`
    insert into playlists (id, seed_ids, strategy, payload)
    values (${id}, ${playlist.seeds.map((seed) => seed.deezerId)}::bigint[], ${playlist.strategy}, ${db.json(payload)})
    on conflict (id) do nothing
  `;
  return id;
}

/** Loads a stored playlist (without previews), or undefined if there's no such id. */
export async function loadPlaylist(db: Db, id: string): Promise<Playlist | undefined> {
  if (!PLAYLIST_ID_PATTERN.test(id)) return undefined;
  const rows = await db`select payload from playlists where id = ${id}`;
  if (rows.length === 0) return undefined;
  return storedPlaylistSchema.parse(rows[0].payload);
}
