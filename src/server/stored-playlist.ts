import { mapWithConcurrency } from "@/lib/async";
import { getDb } from "@/lib/db/client";
import { loadPlaylist, savePlaylist } from "@/lib/db/playlists";
import { logError } from "@/lib/log";
import { DEEZER_CONCURRENCY } from "@/lib/reco/config";
import type { Playlist } from "@/lib/reco/types";
import * as deezer from "@/lib/sources/deezer";

type PreviewDeps = { getTrack: (deezerId: number) => Promise<deezer.DeezerTrackSummary> };

/**
 * Stores the playlist and returns its share id, or undefined when no database is configured or
 * the save fails. A failed save is logged and the playlist is still shown, just without a link.
 */
export async function sharePlaylist(playlist: Playlist): Promise<string | undefined> {
  const db = getDb();
  if (!db || playlist.tracks.length === 0) return undefined;
  try {
    return await savePlaylist(db, playlist);
  } catch (error) {
    logError(error, { step: "savePlaylist" });
    return undefined;
  }
}

/** Fetches fresh 30s previews for a stored playlist (stored rows never keep the expiring URLs). */
export async function withFreshPreviews(playlist: Playlist, deps: PreviewDeps = deezer): Promise<Playlist> {
  const tracks = await mapWithConcurrency(playlist.tracks, DEEZER_CONCURRENCY, async (track) => {
    if (!track.deezerId) return track;
    try {
      const fresh = await deps.getTrack(track.deezerId);
      return { ...track, previewUrl: fresh.previewUrl };
    } catch (error) {
      // Degrade, don't fail: the track keeps its links, just without a preview.
      logError(error, { step: "refreshPreview", deezerId: track.deezerId });
      return track;
    }
  });
  return { ...playlist, tracks };
}

/** Loads a stored playlist with fresh previews, or undefined if it doesn't exist or there's no database. */
export async function getSharedPlaylist(id: string): Promise<Playlist | undefined> {
  const db = getDb();
  if (!db) return undefined;
  const playlist = await loadPlaylist(db, id);
  return playlist && withFreshPreviews(playlist);
}
