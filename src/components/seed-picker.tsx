"use client";

import Form from "next/form";
import { useState } from "react";
import type { SongOption } from "@/app/api/search/route";
import { SEED_COUNT, seedsParam } from "@/lib/seeds";
import { DepthPicker } from "./depth-picker";
import { SongSearch } from "./song-search";

const SLOT_LABELS = ["First song", "Second song", "Third song"] as const;

/** Three song pickers; submitting navigates to /playlist?seeds=a,b,c. */
export function SeedPicker() {
  const [picked, setPicked] = useState<(SongOption | null)[]>(() => Array(SEED_COUNT).fill(null));
  const chosen = picked.filter((song): song is SongOption => song !== null);
  const ready = chosen.length === SEED_COUNT;
  const remaining = SEED_COUNT - chosen.length;

  return (
    <Form action="/playlist" className="mt-10">
      <div className="space-y-2">
        {SLOT_LABELS.map((label, slot) => (
          <SongSearch
            key={label}
            label={label}
            value={picked[slot]}
            excludeIds={chosen.map((song) => song.id)}
            onChange={(song) => setPicked((current) => current.map((existing, i) => (i === slot ? song : existing)))}
          />
        ))}
      </div>
      <input type="hidden" name="seeds" value={seedsParam(chosen.map((song) => song.id))} />
      <DepthPicker />
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={!ready}
          className="rounded-md bg-blue px-6 py-3 font-display text-xl font-extrabold tracking-wide text-paper transition-transform enabled:hover:-translate-y-0.5 enabled:active:translate-y-0 disabled:cursor-not-allowed disabled:bg-rule disabled:text-muted"
        >
          Make my playlist
        </button>
        <p className="text-sm text-muted" aria-live="polite">
          {ready ? "Ready when you are." : `Pick ${remaining} more ${remaining === 1 ? "song" : "songs"}.`}
        </p>
      </div>
    </Form>
  );
}
