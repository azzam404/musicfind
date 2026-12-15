"use client";

import { useState } from "react";
import { logError } from "@/lib/log";

type CopyState = "idle" | "copied" | "failed";

/** Copies "Artist - Title" lines for import tools such as Soundiiz or TuneMyMusic. */
export function CopyTrackList({ text }: { text: string }) {
  const [state, setState] = useState<CopyState>("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch (error) {
      logError(error, { component: "CopyTrackList" });
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={copy}
        className="rounded-md border-2 border-ink px-4 py-2 font-medium hover:border-blue hover:text-blue"
      >
        {state === "copied" ? "Copied track list" : "Copy track list"}
      </button>
      <p className="text-sm text-muted" aria-live="polite">
        {state === "failed"
          ? "Your browser blocked copying. Select the list below and copy it by hand."
          : "Paste it into Soundiiz or TuneMyMusic to save it to your music app."}
      </p>
    </div>
  );
}
