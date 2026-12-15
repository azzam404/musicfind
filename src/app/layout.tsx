import type { Metadata } from "next";
import { Big_Shoulders, Schibsted_Grotesk } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin"],
  weight: ["600", "800", "900"],
  // Next has no fallback metrics for this family; skipping the adjustment avoids a warning per request.
  adjustFontFallback: false,
});

const body = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "musicfind",
  description: "Pick three songs you love and get a playlist of 25 you haven't heard yet.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="mx-auto w-full max-w-3xl px-5 pt-6 sm:px-8">
          <Link
            href="/"
            className="font-display text-2xl font-extrabold tracking-tight text-ink hover:text-blue focus-visible:text-blue"
          >
            musicfind
          </Link>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-20 sm:px-8">{children}</main>
        <footer className="mx-auto w-full max-w-3xl px-5 pb-8 text-sm text-muted sm:px-8">
          Listening data from ListenBrainz and MusicBrainz. Previews from Deezer.
        </footer>
      </body>
    </html>
  );
}
