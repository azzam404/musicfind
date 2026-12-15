import { z } from "zod";
import { createThrottle, getJson, UpstreamError } from "@/lib/http";
import { normalizeTitle } from "@/lib/reco/normalize";

const BASE = "https://musicbrainz.org/ws/2";
const MONTH = 60 * 60 * 24 * 30;

/** MusicBrainz allows ~1 request per second per client. */
const throttle = createThrottle(1100);

const recordingSchema = z.object({
  id: z.string(),
  title: z.string(),
  score: z.number().optional(),
  "artist-credit": z.array(z.object({ artist: z.object({ id: z.string(), name: z.string() }) })).optional(),
});

const isrcResponseSchema = z.object({ recordings: z.array(recordingSchema) });
const searchResponseSchema = z.object({ recordings: z.array(recordingSchema) });

export type MusicBrainzRecording = {
  recordingMbid: string;
  artistMbids: string[];
};

function toRecording(recording: z.infer<typeof recordingSchema>): MusicBrainzRecording {
  return {
    recordingMbid: recording.id,
    artistMbids: (recording["artist-credit"] ?? []).map((credit) => credit.artist.id),
  };
}

/**
 * Every recording that carries this ISRC, title matches first. Several recordings often share an
 * ISRC and MusicBrainz returns them in no fixed order, so callers should try each.
 * Empty when MusicBrainz doesn't know the ISRC.
 */
export async function recordingsByIsrc(isrc: string, title: string): Promise<MusicBrainzRecording[]> {
  const url = `${BASE}/isrc/${encodeURIComponent(isrc)}?fmt=json&inc=artist-credits`;
  try {
    const body = await throttle(() => getJson(url, isrcResponseSchema, { source: "musicbrainz", revalidate: MONTH }));
    const wanted = normalizeTitle(title);
    const matching = body.recordings.filter((r) => normalizeTitle(r.title) === wanted);
    const others = body.recordings.filter((r) => normalizeTitle(r.title) !== wanted);
    return [...matching, ...others].map(toRecording);
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return [];
    throw error;
  }
}

/** Fallback when there is no ISRC match: search by artist + title and accept only confident hits. */
export async function searchRecording(artist: string, title: string): Promise<MusicBrainzRecording | undefined> {
  const escape = (value: string) => value.replace(/["\\]/g, "\\$&");
  const query = `recording:"${escape(title)}" AND artist:"${escape(artist)}"`;
  const url = `${BASE}/recording?query=${encodeURIComponent(query)}&fmt=json&limit=5`;
  const body = await throttle(() => getJson(url, searchResponseSchema, { source: "musicbrainz", revalidate: MONTH }));
  const wanted = normalizeTitle(title);
  const recording = body.recordings.find((r) => (r.score ?? 0) >= 90 && normalizeTitle(r.title) === wanted);
  return recording ? toRecording(recording) : undefined;
}
