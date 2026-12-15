"use client";

import Link from "next/link";
import { useState } from "react";
import { logError } from "@/lib/log";

type CopyState = "idle" | "copied" | "failed";

/** A stable link to this exact playlist, with a copy button. */
export function ShareLink({ id }: { id: string }) {
  const [state, setState] = useState<CopyState>("idle");
  const path = `/p/${id}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).toString());
      setState("copied");
    } catch (error) {
      logError(error, { component: "ShareLink" });
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={copy}
        className="rounded-md bg-blue px-4 py-2 font-medium text-paper hover:bg-pink hover:text-ink"
      >
        {state === "copied" ? "Copied link" : "Copy share link"}
      </button>
      <p className="text-sm text-muted" aria-live="polite">
        {state === "failed" ? (
          "Your browser blocked copying. Use the link instead: "
        ) : (
          "This link always opens these same songs: "
        )}
        <Link href={path} className="text-blue underline underline-offset-4">
          {path}
        </Link>
      </p>
    </div>
  );
}
