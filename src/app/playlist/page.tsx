import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Overprint } from "@/components/overprint";
import { PlaylistView } from "@/components/playlist-view";
import { logError } from "@/lib/log";
import { parseSeeds } from "@/lib/seeds";
import { buildPlaylist } from "@/server/playlist";
import { sharePlaylist } from "@/server/stored-playlist";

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
  const shareId = await sharePlaylist(playlist);
  return <PlaylistView playlist={playlist} shareId={shareId} />;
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
