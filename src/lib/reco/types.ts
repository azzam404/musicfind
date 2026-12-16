import type { Depth } from "./depth";

/** A song the user picked, resolved on Deezer (and MusicBrainz when possible). */
export type SeedTrack = {
  deezerId: number;
  title: string;
  artist: string;
  deezerArtistId?: number;
  isrc?: string;
  artworkUrl?: string;
  /** Every MusicBrainz recording the song maps to; listening data often sits on only one of them. */
  recordingMbids: string[];
  artistMbid?: string;
};

/** Display details already known for a candidate, so hydration can skip a lookup. */
export type TrackDisplay = {
  deezerId?: number;
  album?: string;
  artworkUrl?: string;
  previewUrl?: string;
  deezerUrl?: string;
  /** Deezer popularity, used for the familiar ↔ deep cuts setting (not shown or stored). */
  rank?: number;
};

/** A similar recording returned by a similarity source for one seed, in ranked order. */
export type SimilarRecording = {
  mbid?: string;
  title: string;
  artist: string;
  /** Source-specific score; only the rank order is used for fusion. */
  score: number;
  display?: TrackDisplay;
};

/** One seed's ranked list of similar recordings. */
export type SeedCandidates = {
  seed: SeedTrack;
  similar: SimilarRecording[];
};

/** A candidate after merging lists across seeds. */
export type RankedCandidate = {
  key: string;
  title: string;
  artist: string;
  mbid?: string;
  /** Reciprocal rank fusion score across all seeds. */
  rrf: number;
  /** Deezer ids of the seeds that produced this candidate. */
  seedIds: number[];
  display?: TrackDisplay;
};

export type ServiceLinks = {
  spotify: string;
  appleMusic: string;
  youtubeMusic: string;
};

export type PlaylistTrack = {
  position: number;
  title: string;
  artist: string;
  /** Deezer track id, used to fetch a fresh preview when a stored playlist is opened. */
  deezerId?: number;
  album?: string;
  artworkUrl?: string;
  previewUrl?: string;
  deezerUrl?: string;
  /** Titles of the seeds this track was found through. */
  because: string[];
  links: ServiceLinks;
};

/**
 * How the playlist is split between seeds (see docs/plans/PLAN-recommendations.md):
 * - intersection: all seeds related; songs shared by several seeds rank first
 * - blend: two related seeds plus an outlier; slots split ~2/3 + 1/3
 * - round-robin: unrelated seeds; each gets an equal share, interleaved
 */
export type Strategy = "intersection" | "blend" | "round-robin";

export type Playlist = {
  seeds: SeedTrack[];
  strategy: Strategy;
  /** The familiar ↔ deep cuts setting it was built with. */
  depth: Depth;
  /** One sentence telling the listener how their three songs were combined. */
  strategyNote: string;
  tracks: PlaylistTrack[];
  /** Plain-language notes about limits hit while building (e.g. a seed with little data). */
  notes: string[];
};
