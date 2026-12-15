import Image from "next/image";
import type { PlaylistTrack } from "@/lib/reco/types";
import { PreviewButton, PreviewPlayerProvider } from "./preview-player";

function joinTitles(titles: string[]): string {
  const quoted = titles.map((title) => `“${title}”`);
  if (quoted.length <= 1) return quoted.join("");
  return `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
}

export function TrackList({ tracks }: { tracks: PlaylistTrack[] }) {
  return (
    <PreviewPlayerProvider>
      <ol className="divide-y divide-rule border-y border-rule">
        {tracks.map((track) => (
          <TrackRow key={`${track.position}-${track.title}`} track={track} />
        ))}
      </ol>
    </PreviewPlayerProvider>
  );
}

function TrackRow({ track }: { track: PlaylistTrack }) {
  return (
    <li className="grid grid-cols-[2.25rem_auto_1fr_auto] items-start gap-x-4 py-5 sm:grid-cols-[3rem_auto_1fr_auto]">
      <span aria-hidden="true" className="pt-1 font-display text-3xl leading-none font-black text-pink tabular-nums">
        {String(track.position).padStart(2, "0")}
      </span>
      {track.artworkUrl ? (
        <Image src={track.artworkUrl} alt="" width={64} height={64} className="size-14 sm:size-16" />
      ) : (
        <span aria-hidden="true" className="size-14 bg-rule sm:size-16" />
      )}
      <div className="min-w-0">
        <p className="font-medium text-pretty">{track.title}</p>
        <p className="text-muted">{track.artist}</p>
        {track.because.length > 0 && (
          <p className="mt-1 text-sm text-muted">Because you picked {joinTitles(track.because)}</p>
        )}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <ServiceLink href={track.links.spotify} service="Spotify" title={track.title} />
          <ServiceLink href={track.links.appleMusic} service="Apple Music" title={track.title} />
          <ServiceLink href={track.links.youtubeMusic} service="YouTube Music" title={track.title} />
        </p>
      </div>
      {track.previewUrl ? (
        <PreviewButton url={track.previewUrl} title={`${track.title} by ${track.artist}`} />
      ) : (
        <span className="pt-3 text-xs text-muted">No preview</span>
      )}
    </li>
  );
}

function ServiceLink({ href, service, title }: { href: string; service: string; title: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-blue underline decoration-rule underline-offset-4 hover:decoration-blue"
      aria-label={`Open ${title} in ${service} (opens in a new tab)`}
    >
      {service}
    </a>
  );
}
