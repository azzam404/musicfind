import type { ServiceLinks } from "@/lib/reco/types";

/** Search links that open a song in each streaming service — no accounts or API access needed. */
export function serviceLinks(artist: string, title: string): ServiceLinks {
  const query = encodeURIComponent(`${artist} ${title}`);
  return {
    spotify: `https://open.spotify.com/search/${query}`,
    appleMusic: `https://music.apple.com/search?term=${query}`,
    youtubeMusic: `https://music.youtube.com/search?q=${query}`,
  };
}

/** Plain "Artist - Title" lines, the format playlist-import tools (Soundiiz, TuneMyMusic) accept. */
export function trackListText(tracks: ReadonlyArray<{ artist: string; title: string }>): string {
  return tracks.map((track) => `${track.artist} - ${track.title}`).join("\n");
}
