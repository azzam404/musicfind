/** A song the user picked, resolved on Deezer (and MusicBrainz when possible). */
export type SeedTrack = {
  deezerId: number;
  title: string;
  artist: string;
  isrc?: string;
  artworkUrl?: string;
  recordingMbid?: string;
};

/** A similar recording returned by a similarity source for one seed, in ranked order. */
export type SimilarRecording = {
  mbid?: string;
  title: string;
  artist: string;
  /** Source-specific score; only the rank order is used for fusion. */
  score: number;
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
  album?: string;
  artworkUrl?: string;
  previewUrl?: string;
  deezerUrl?: string;
  /** Titles of the seeds this track was found through. */
  because: string[];
  links: ServiceLinks;
};

export type Strategy = "intersection";

export type Playlist = {
  seeds: SeedTrack[];
  strategy: Strategy;
  tracks: PlaylistTrack[];
  /** Plain-language notes about limits hit while building (e.g. a seed with little data). */
  notes: string[];
};
