const VERSION_WORDS =
  /\b(remaster(ed)?|live|version|edit|mix|remix|mono|stereo|acoustic|demo|deluxe|radio|single|bonus|explicit|feat\.?|ft\.?|featuring)\b/i;

const BRACKETED = /\s*[([{]([^)\]}]*)[)\]}]/g;
const DASH_SUFFIX = /\s+-\s+(.*)$/;
const FEATURING = /\s+(feat\.?|ft\.?|featuring)\s+.*$/i;
const ARTIST_SPLIT = /\s*(?:,|&|\s\bx\b\s|\bfeat\.?|\bft\.?|\bfeaturing\b)\s*/i;

function fold(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Normalises a track title so that versions of the same song compare equal:
 * "Song (Remastered 2011)", "Song - Live", "Song [feat. X]" → "song".
 * Parentheticals that are part of the real title (e.g. "(Tunnels)") are kept.
 */
export function normalizeTitle(title: string): string {
  let result = title.replace(BRACKETED, (match, inner: string) => (VERSION_WORDS.test(inner) ? "" : match));
  const dash = result.match(DASH_SUFFIX);
  if (dash && VERSION_WORDS.test(dash[1])) result = result.slice(0, dash.index);
  result = result.replace(FEATURING, "");
  return fold(result);
}

/** The first credited artist, normalised: "Simon & Garfunkel" → "simon", "The Smiths" → "smiths". */
export function primaryArtist(artist: string): string {
  const first = artist.split(ARTIST_SPLIT)[0] ?? artist;
  return fold(first).replace(/^the\s+/, "");
}

/** Stable identity for de-duplicating a song across sources and versions. */
export function trackKey(artist: string, title: string): string {
  return `${primaryArtist(artist)}::${normalizeTitle(title)}`;
}
