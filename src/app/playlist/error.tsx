"use client";

import Link from "next/link";

export default function PlaylistError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="pt-16" role="alert">
      <h1 className="font-display text-5xl font-black uppercase">The music services didn&apos;t answer</h1>
      <p className="mt-4 max-w-[52ch] text-lg text-muted">
        One of the services we use for listening data is slow or down right now. Your songs are fine. Try again in a
        moment.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-blue px-6 py-3 font-display text-xl font-extrabold text-paper"
        >
          Try again
        </button>
        <Link href="/" className="font-medium text-blue underline underline-offset-4">
          Pick different songs
        </Link>
      </div>
    </section>
  );
}
