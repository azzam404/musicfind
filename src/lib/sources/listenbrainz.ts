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

const similarRecordingSchema = z.object({
  recording_mbid: z.string(),
  recording_name: z.string(),
  artist_credit_name: z.string(),
  score: z.number(),
  reference_mbid: z.string().optional(),
});

const similarRecordingsResponseSchema = z.array(similarRecordingSchema);

/** Recordings similar to one recording, best first. Empty when ListenBrainz has no data for it. */
export async function similarRecordings(recordingMbid: string): Promise<SimilarRecording[]> {
  const url =
    `${LABS}/similar-recordings/json?recording_mbids=${encodeURIComponent(recordingMbid)}` +
    `&algorithm=${SIMILAR_RECORDINGS_ALGORITHM}`;
  const body = await getJson(url, similarRecordingsResponseSchema, { source: "listenbrainz", revalidate: MONTH });
  return body
    .filter((row) => row.recording_mbid !== recordingMbid)
    .sort((a, b) => b.score - a.score)
    .map((row) => ({
      mbid: row.recording_mbid,
      title: row.recording_name,
      artist: row.artist_credit_name,
      score: row.score,
    }));
}
