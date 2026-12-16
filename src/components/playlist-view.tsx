import Link from "next/link";
import { CopyTrackList } from "@/components/copy-track-list";
import { DepthSwitcher } from "@/components/depth-switcher";
import { Overprint } from "@/components/overprint";
import { ShareLink } from "@/components/share-link";
import { TrackList } from "@/components/track-list";
import { trackListText } from "@/lib/links";
import { DEPTH_LABELS } from "@/lib/reco/depth";
import type { Playlist } from "@/lib/reco/types";

/** A finished playlist: the seeds, how they were combined, the tracks and the export buttons. */
export function PlaylistView({
  playlist,
  shareId,
  canSwitchDepth = false,
}: {
  playlist: Playlist;
  shareId?: string;
  /** Show links to rebuild the same seeds at another depth (not on a shared, fixed playlist). */
  canSwitchDepth?: boolean;
}) {
  const { seeds, tracks, notes, strategyNote, depth } = playlist;

  return (
    <section className="pt-12">
      <p className="text-muted">Made from</p>
      <h1 className="mt-2 font-display text-[clamp(2.5rem,8vw,4.75rem)] leading-[0.92] font-black tracking-tight uppercase">
        {seeds.map((seed) => (
          <Overprint key={seed.deezerId} text={seed.title} settle className="text-balance" />
        ))}
      </h1>
      <p className="mt-4 text-muted">{seeds.map((seed) => seed.artist).join(", ")}</p>
      {tracks.length > 0 && <p className="mt-6 max-w-[60ch] text-lg">{strategyNote}</p>}
      {tracks.length > 0 && (
        <div className="mt-4">
          {canSwitchDepth ? (
            <DepthSwitcher seedIds={seeds.map((seed) => seed.deezerId)} current={depth} />
          ) : (
            <p className="text-sm text-muted">Setting: {DEPTH_LABELS[depth]}</p>
          )}
        </div>
      )}

      {notes.length > 0 && (
        <ul className="mt-6 space-y-1 border-l-4 border-pink pl-4 text-sm">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}

      {tracks.length === 0 ? (
        <div className="mt-12">
          <p className="text-lg">
            We couldn&apos;t find enough listening data for these songs yet. Try swapping one for something a bit better
            known.
          </p>
          <Link href="/" className="mt-6 inline-block font-medium text-blue underline underline-offset-4">
            Pick different songs
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-10 mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-extrabold">{tracks.length} songs for you</h2>
            <Link href="/" className="font-medium text-blue underline underline-offset-4">
              Start over
            </Link>
          </div>
          <TrackList tracks={tracks} />
          <div className="mt-10 space-y-4">
            {shareId && <ShareLink id={shareId} />}
            <CopyTrackList text={trackListText(tracks)} />
          </div>
        </>
      )}
    </section>
  );
}
