/** Number of tracks in a generated playlist (decided 2026-12-15). */
export const PLAYLIST_LENGTH = 25;

/** Max tracks by any one artist in a playlist. */
export const MAX_TRACKS_PER_ARTIST = 2;

/** Max tracks by an artist who made one of the seed songs. */
export const MAX_TRACKS_PER_SEED_ARTIST = 1;

/** Reciprocal rank fusion damping constant: score = Σ 1 / (RRF_K + rank). */
export const RRF_K = 60;

/** Below this many similar recordings, a seed falls back to similar artists' top tracks. */
export const SPARSE_SEED_THRESHOLD = 10;

/** How many of a seed's MusicBrainz recordings to try for similarity data. */
export const MAX_RECORDINGS_PER_SEED = 3;

/** Artist-level fallback: how many similar artists, and how many top tracks from each. */
export const FALLBACK_ARTISTS = 12;
export const TRACKS_PER_FALLBACK_ARTIST = 2;

/**
 * Two seeds are "linked" when the artists in their similar lists overlap at least this much
 * (overlap coefficient over the top OVERLAP_TOP_N). Calibrated 2026-12-15 on live data:
 * related pairs scored 0.13–0.38, unrelated pairs 0.00–0.05.
 */
export const LINK_THRESHOLD = 0.1;
/** …and share at least this many artists (linked pairs shared 5+, unrelated ~2). */
export const MIN_SHARED_ARTISTS = 3;
export const OVERLAP_TOP_N = 50;

/** How many Deezer lookups run at once. */
export const DEEZER_CONCURRENCY = 5;

/**
 * Familiar ↔ deep cuts. Each candidate's score is multiplied by 1 − weight × p, where p runs from
 * −1 (least-played candidate in its group) to +1 (most-played), on a log scale of Deezer's track
 * rank. A positive weight favours less-played songs; a negative one favours hits. Unknown rank: p = 0.
 */
export const POPULARITY_WEIGHT = { familiar: -0.4, balanced: 0.25, deep: 0.85 } as const;

/**
 * Each group first picks this many times its quota on relevance alone; those songs are looked up on
 * Deezer (for previews and rank) and the depth setting chooses the final ones from that pool.
 */
export const POOL_FACTOR = 2;
