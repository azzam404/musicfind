import { z } from "zod";
import { getJson } from "@/lib/http";
import type { SimilarRecording } from "@/lib/reco/types";

const LABS = "https://labs.api.listenbrainz.org";
const MONTH = 60 * 60 * 24 * 30;

/**
 * Session-based similarity: recordings people listen to in the same sessions.
 * This is a Labs dataset — the algorithm id may change; keep it in one place.
 */
const SIMILAR_RECORDINGS_ALGORITHM = "session_based_days_9000_session_300_contribution_5_threshold_15_limit_50_skip_30";

// Rows can come back with every field null (e.g. a recording since merged or deleted in MusicBrainz).
const similarRecordingSchema = z.object({
  recording_mbid: z.string().nullable(),
  recording_name: z.string().nullable(),
  artist_credit_name: z.string().nullable(),
  score: z.number(),
  reference_mbid: z.string().nullish(),
});

type CompleteRow = { recording_mbid: string; recording_name: string; artist_credit_name: string; score: number };

function isComplete(row: z.infer<typeof similarRecordingSchema>): row is z.infer<typeof similarRecordingSchema> & CompleteRow {
  return Boolean(row.recording_mbid && row.recording_name && row.artist_credit_name);
}

const similarRecordingsResponseSchema = z.array(similarRecordingSchema);

const SIMILAR_ARTISTS_ALGORITHM =
  "session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30";

const similarArtistSchema = z.object({
  artist_mbid: z.string().nullable(),
  name: z.string().nullable(),
  score: z.number(),
});

export type SimilarArtist = { mbid: string; name: string; score: number };

/** Artists listened to in the same sessions as this artist, best first. */
export async function similarArtists(artistMbid: string): Promise<SimilarArtist[]> {
  const url =
    `${LABS}/similar-artists/json?artist_mbids=${encodeURIComponent(artistMbid)}` +
    `&algorithm=${SIMILAR_ARTISTS_ALGORITHM}`;
  const body = await getJson(url, z.array(similarArtistSchema), { source: "listenbrainz", revalidate: MONTH });
  return body
    .flatMap((row) => (row.artist_mbid && row.name ? [{ mbid: row.artist_mbid, name: row.name, score: row.score }] : []))
    .filter((artist) => artist.mbid !== artistMbid)
    .sort((a, b) => b.score - a.score);
}

/** Recordings similar to one recording, best first. Empty when ListenBrainz has no data for it. */
export async function similarRecordings(recordingMbid: string): Promise<SimilarRecording[]> {
  const url =
    `${LABS}/similar-recordings/json?recording_mbids=${encodeURIComponent(recordingMbid)}` +
    `&algorithm=${SIMILAR_RECORDINGS_ALGORITHM}`;
  const body = await getJson(url, similarRecordingsResponseSchema, { source: "listenbrainz", revalidate: MONTH });
  return body
    .filter(isComplete)
    .filter((row) => row.recording_mbid !== recordingMbid)
    .sort((a, b) => b.score - a.score)
    .map((row) => ({
      mbid: row.recording_mbid,
      title: row.recording_name,
      artist: row.artist_credit_name,
      score: row.score,
    }));
}
