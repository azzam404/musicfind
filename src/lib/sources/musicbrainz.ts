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

/** Looks up a recording by ISRC. Returns undefined when MusicBrainz has no recording for it. */
export async function recordingByIsrc(isrc: string, title: string): Promise<MusicBrainzRecording | undefined> {
  const url = `${BASE}/isrc/${encodeURIComponent(isrc)}?fmt=json&inc=artist-credits`;
  try {
    const body = await throttle(() => getJson(url, isrcResponseSchema, { source: "musicbrainz", revalidate: MONTH }));
    // Several recordings can share an ISRC; prefer the one whose title matches.
    const wanted = normalizeTitle(title);
    const recording = body.recordings.find((r) => normalizeTitle(r.title) === wanted) ?? body.recordings[0];
    return recording ? toRecording(recording) : undefined;
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return undefined;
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
