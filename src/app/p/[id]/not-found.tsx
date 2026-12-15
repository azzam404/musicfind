import Link from "next/link";

export default function SharedPlaylistNotFound() {
  return (
    <section className="pt-16">
      <h1 className="font-display text-5xl font-black uppercase">No playlist at this link</h1>
      <p className="mt-4 max-w-[52ch] text-lg text-muted">
        Check that the link was copied in full. Or pick three songs and make a new one.
      </p>
      <Link href="/" className="mt-8 inline-block rounded-md bg-blue px-6 py-3 font-display text-xl font-extrabold text-paper">
        Pick three songs
      </Link>
    </section>
  );
}
