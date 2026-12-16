import { z } from "zod";
import { getJson, UpstreamError } from "@/lib/http";
import { normalizeTitle, primaryArtist } from "@/lib/reco/normalize";

const BASE = "https://api.deezer.com";

/** Deezer preview URLs are signed and expire after ~12h — never cache responses that carry them for long. */
const PREVIEW_SAFE_TTL = 60 * 60;

const deezerTrackSchema = z.object({
  id: z.number(),
  title: z.string(),
  isrc: z.string().optional(),
  link: z.string().optional(),
  preview: z.string().optional(),
  rank: z.number().optional(),
  artist: z.object({ id: z.number(), name: z.string() }),
  album: z
    .object({ title: z.string().optional(), cover_medium: z.string().nullish(), cover_big: z.string().nullish() })
    .optional(),
});

/** Deezer reports some failures (e.g. quota) as HTTP 200 with an `error` object. */
const deezerErrorSchema = z.object({ error: z.object({ message: z.string(), code: z.number().optional() }) });

const searchResponseSchema = z.union([deezerErrorSchema, z.object({ data: z.array(deezerTrackSchema) })]);
const trackResponseSchema = z.union([deezerErrorSchema, deezerTrackSchema]);

type DeezerTrack = z.infer<typeof deezerTrackSchema>;

export type DeezerTrackSummary = {
  deezerId: number;
  title: string;
  artist: string;
  artistId: number;
  album?: string;
  isrc?: string;
  artworkUrl?: string;
  previewUrl?: string;
  deezerUrl?: string;
  /** Deezer's popularity score for the track (higher is more played). */
  rank?: number;
};

function toSummary(track: DeezerTrack): DeezerTrackSummary {
  return {
    deezerId: track.id,
    title: track.title,
    artist: track.artist.name,
    artistId: track.artist.id,
    album: track.album?.title,
    isrc: track.isrc,
    artworkUrl: track.album?.cover_medium ?? undefined,
    previewUrl: track.preview || undefined,
    deezerUrl: track.link,
    rank: track.rank || undefined,
  };
}

function unwrap<T extends object>(body: T | z.infer<typeof deezerErrorSchema>): T {
  if ("error" in body) throw new UpstreamError("deezer", body.error.message);
  return body as T;
}

/** Free-text song search for the seed picker. */
export async function searchTracks(query: string, limit = 8): Promise<DeezerTrackSummary[]> {
  const url = `${BASE}/search/track?q=${encodeURIComponent(query)}&limit=${limit}`;
  const body = unwrap(await getJson(url, searchResponseSchema, { source: "deezer", revalidate: PREVIEW_SAFE_TTL }));
  return body.data.map(toSummary);
}

export async function getTrack(deezerId: number): Promise<DeezerTrackSummary> {
  const url = `${BASE}/track/${deezerId}`;
  return toSummary(unwrap(await getJson(url, trackResponseSchema, { source: "deezer", revalidate: PREVIEW_SAFE_TTL })));
}

const artistSchema = z.object({ id: z.number(), name: z.string() });
const artistListSchema = z.union([deezerErrorSchema, z.object({ data: z.array(artistSchema) })]);
const trackListSchema = z.union([deezerErrorSchema, z.object({ data: z.array(deezerTrackSchema) })]);
const WEEK = 60 * 60 * 24 * 7;

export type DeezerArtist = z.infer<typeof artistSchema>;

/**
 * The Deezer artist id for a name from another source, matched on the normalised name.
 * Uses plain search: Deezer's `artist:"…"` field search returns nothing for many well-known artists.
 */
export async function findArtist(name: string): Promise<number | undefined> {
  const url = `${BASE}/search/artist?q=${encodeURIComponent(name)}&limit=5`;
  const body = unwrap(await getJson(url, artistListSchema, { source: "deezer", revalidate: WEEK }));
  const wanted = primaryArtist(name);
  return body.data.find((artist) => primaryArtist(artist.name) === wanted)?.id;
}

/** Deezer's "related artists" for an artist. */
export async function relatedArtists(artistId: number, limit: number): Promise<DeezerArtist[]> {
  const url = `${BASE}/artist/${artistId}/related?limit=${limit}`;
  return unwrap(await getJson(url, artistListSchema, { source: "deezer", revalidate: WEEK })).data;
}

/** An artist's most popular tracks, with previews. */
export async function artistTopTracks(artistId: number, limit: number): Promise<DeezerTrackSummary[]> {
  const url = `${BASE}/artist/${artistId}/top?limit=${limit}`;
  const body = unwrap(await getJson(url, trackListSchema, { source: "deezer", revalidate: PREVIEW_SAFE_TTL }));
  return body.data.map(toSummary);
}

/**
 * Finds the Deezer track for an artist + title from another source.
 * Returns undefined when no result matches the normalised title and primary artist.
 */
export async function findTrack(artist: string, title: string): Promise<DeezerTrackSummary | undefined> {
  const wantTitle = normalizeTitle(title);
  const wantArtist = primaryArtist(artist);
  const matches = (track: DeezerTrackSummary) =>
    normalizeTitle(track.title) === wantTitle && primaryArtist(track.artist) === wantArtist;

  // The same song often appears on several releases (album, compilations, mixtapes). The most played
  // copy is almost always the original, and its rank is what the depth setting should see.
  const mostPlayed = (tracks: DeezerTrackSummary[]) =>
    tracks.filter(matches).reduce<DeezerTrackSummary | undefined>(
      (best, track) => (!best || (track.rank ?? 0) > (best.rank ?? 0) ? track : best),
      undefined,
    );

  // Deezer's field search is precise but misses some well-known tracks; plain search catches those.
  const strict = mostPlayed(await searchTracks(`artist:"${artist}" track:"${title}"`, 5));
  if (strict) return strict;
  return mostPlayed(await searchTracks(`${artist} ${title}`, 10));
}
