/** Number of tracks in a generated playlist (decided 2026-12-15). */
export const PLAYLIST_LENGTH = 25;

/** Max tracks by any one artist in a playlist. */
export const MAX_TRACKS_PER_ARTIST = 2;

/** Max tracks by an artist who made one of the seed songs. */
export const MAX_TRACKS_PER_SEED_ARTIST = 1;

/** Reciprocal rank fusion damping constant: score = Σ 1 / (RRF_K + rank). */
export const RRF_K = 60;

/** Below this many similar recordings, a seed is reported as having limited data. */
export const SPARSE_SEED_THRESHOLD = 10;

/** How many Deezer lookups run at once when hydrating the final playlist. */
export const HYDRATE_CONCURRENCY = 5;
