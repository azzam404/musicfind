"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import type { SongOption } from "@/app/api/search/route";
import { logError } from "@/lib/log";

type SongSearchProps = {
  label: string;
  value: SongOption | null;
  onChange: (song: SongOption | null) => void;
  /** Songs already picked in other slots; hidden from results. */
  excludeIds: number[];
};

type Status = "idle" | "loading" | "error" | "empty";

const DEBOUNCE_MS = 250;

/** Accessible combobox (WAI-ARIA 1.2 pattern) that searches songs as you type. */
export function SongSearch({ label, value, onChange, excludeIds }: SongSearchProps) {
  const id = useId();
  const listboxId = `${id}-listbox`;
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SongOption[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inflight = useRef<AbortController | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  const visible = options.filter((option) => !excludeIds.includes(option.id));

  function search(text: string) {
    clearTimeout(timer.current);
    inflight.current?.abort();
    if (text.trim().length < 2) {
      setOptions([]);
      setStatus("idle");
      setOpen(false);
      return;
    }
    setStatus("loading");
    timer.current = setTimeout(async () => {
      const controller = new AbortController();
      inflight.current = controller;
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(text.trim())}`, { signal: controller.signal });
        const body: { options?: SongOption[]; error?: string } = await response.json();
        if (!response.ok || !body.options) {
          setStatus("error");
          setMessage(body.error ?? "Song search isn't responding. Try again in a moment.");
          setOptions([]);
        } else {
          setOptions(body.options);
          setStatus(body.options.length ? "idle" : "empty");
        }
        setActiveIndex(-1);
        setOpen(true);
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus("error");
        setMessage("Song search isn't responding. Check your connection and try again.");
        setOpen(true);
        // Shown to the user above; rethrowing inside a timer would only surface as an unhandled rejection.
        logError(error, { component: "SongSearch" });
      }
    }, DEBOUNCE_MS);
  }

  function choose(option: SongOption) {
    onChange(option);
    setQuery("");
    setOptions([]);
    setOpen(false);
    setActiveIndex(-1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, visible.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open && activeIndex >= 0 && visible[activeIndex]) {
      event.preventDefault();
      choose(visible[activeIndex]);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  if (value) {
    return (
      <div className="flex items-center gap-4 border-b-2 border-ink py-3">
        <Artwork src={value.artworkUrl} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{value.title}</p>
          <p className="truncate text-sm text-muted">{value.artist}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          className="rounded px-2 py-1 text-sm font-medium text-blue underline-offset-4 hover:underline"
          aria-label={`Change ${label.toLowerCase()}: ${value.title}`}
        >
          Change
        </button>
      </div>
    );
  }

  const showList = open && (visible.length > 0 || status === "empty" || status === "error");

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search for a song or artist"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          search(event.target.value);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => visible.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        className="w-full border-b-2 border-rule bg-transparent py-4 text-lg placeholder:text-muted focus:border-blue focus:outline-none"
      />
      <span aria-live="polite" className="sr-only">
        {status === "loading" ? "Searching" : open && visible.length > 0 ? `${visible.length} songs found` : ""}
      </span>
      <ul
        id={listboxId}
        role="listbox"
        aria-label={`${label} results`}
        hidden={!showList}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-md border border-rule bg-surface py-1 shadow-[4px_4px_0_var(--blue)]"
      >
        {status === "error" && <li className="px-4 py-3 text-sm">{message}</li>}
        {status === "empty" && <li className="px-4 py-3 text-sm">No songs match “{query}”. Try the artist name too.</li>}
        {visible.map((option, index) => (
          <li
            key={option.id}
            id={`${id}-option-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option)}
            onMouseEnter={() => setActiveIndex(index)}
            className={`flex cursor-pointer items-center gap-3 px-4 py-2 ${index === activeIndex ? "bg-blue text-paper" : ""}`}
          >
            <Artwork src={option.artworkUrl} size={40} />
            <span className="min-w-0">
              <span className="block truncate font-medium">{option.title}</span>
              <span className={`block truncate text-sm ${index === activeIndex ? "opacity-85" : "text-muted"}`}>
                {option.artist}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Artwork({ src, size }: { src?: string; size: number }) {
  if (!src) return <span aria-hidden="true" className="shrink-0 bg-rule" style={{ width: size, height: size }} />;
  return <Image src={src} alt="" width={size} height={size} className="shrink-0" />;
}
