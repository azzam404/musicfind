import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CopyTrackList } from "@/components/copy-track-list";
import { Overprint } from "@/components/overprint";
import { TrackList } from "@/components/track-list";
import { trackListText } from "@/lib/links";
import { logError } from "@/lib/log";
import { parseSeeds } from "@/lib/seeds";
import { buildPlaylist } from "@/server/playlist";

export const metadata: Metadata = {
  title: "Your musicfind playlist",
};

export default async function PlaylistPage({ searchParams }: PageProps<"/playlist">) {
  const { seeds } = await searchParams;
  const seedIds = parseSeeds(seeds);

  if (!seedIds) {
    return (
      <section className="pt-16">
        <h1 className="font-display text-5xl font-black uppercase">This link needs three songs</h1>
        <p className="mt-4 max-w-[52ch] text-lg text-muted">
          A playlist is made from three different songs. Pick them on the start page and we&apos;ll build it.
        </p>
        <Link href="/" className="mt-8 inline-block rounded-md bg-blue px-6 py-3 font-display text-xl font-extrabold text-paper">
          Pick three songs
        </Link>
      </section>
    );
  }

  return (
    <Suspense key={seedIds.join(",")} fallback={<Building />}>
      <PlaylistResult seedIds={seedIds} />
    </Suspense>
  );
}

async function PlaylistResult({ seedIds }: { seedIds: number[] }) {
  let playlist;
  try {
    playlist = await buildPlaylist(seedIds);
  } catch (error) {
    logError(error, { route: "/playlist", seedIds });
    throw error;
  }

  const { seeds, tracks, notes, strategyNote } = playlist;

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
          <div className="mt-10">
            <CopyTrackList text={trackListText(tracks)} />
          </div>
        </>
      )}
    </section>
  );
}

function Building() {
  return (
    <section className="pt-12" aria-busy="true">
      <p className="font-display text-5xl font-black uppercase">
        <Overprint text="Listening…" />
      </p>
      <p className="mt-4 max-w-[52ch] text-lg text-muted" role="status">
        Finding what people who play your three songs also play. This takes a few seconds the first time.
      </p>
    </section>
  );
}
