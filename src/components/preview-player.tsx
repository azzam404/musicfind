"use client";

import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";

type PreviewContextValue = {
  playingUrl: string | null;
  toggle: (url: string) => void;
};

const PreviewContext = createContext<PreviewContextValue | null>(null);

/** One shared audio element for the whole playlist, so only one preview plays at a time. */
export function PreviewPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "none";
    const stop = () => setPlayingUrl(null);
    audio.addEventListener("ended", stop);
    audio.addEventListener("error", stop);
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeEventListener("ended", stop);
      audio.removeEventListener("error", stop);
    };
  }, []);

  function toggle(url: string) {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingUrl === url) {
      audio.pause();
      setPlayingUrl(null);
      return;
    }
    audio.src = url;
    setPlayingUrl(url);
    audio.play().catch(() => setPlayingUrl(null));
  }

  return <PreviewContext value={{ playingUrl, toggle }}>{children}</PreviewContext>;
}

export function PreviewButton({ url, title }: { url: string; title: string }) {
  const context = use(PreviewContext);
  if (!context) throw new Error("PreviewButton must be inside PreviewPlayerProvider");
  const playing = context.playingUrl === url;

  return (
    <button
      type="button"
      onClick={() => context.toggle(url)}
      aria-pressed={playing}
      aria-label={playing ? `Pause preview of ${title}` : `Play 30-second preview of ${title}`}
      className={`grid size-11 shrink-0 place-items-center rounded-full border-2 transition-colors ${
        playing ? "border-pink bg-pink text-paper" : "border-ink text-ink hover:border-blue hover:text-blue"
      }`}
    >
      {playing ? (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 fill-current">
          <rect x="3" y="2" width="3.5" height="12" />
          <rect x="9.5" y="2" width="3.5" height="12" />
        </svg>
      ) : (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="ml-0.5 size-4 fill-current">
          <path d="M3 1.5v13l11-6.5z" />
        </svg>
      )}
    </button>
  );
}
