# PLAN: Recommendation engine

Status: draft for review · 2026-12-15

## Goal

The user enters **3 songs they like**, and musicfind returns a playlist of about 25 songs they probably
don't know yet but will enjoy. Every track shows a short reason ("because you liked X and Y").

## Constraints that shape the design

- **No Spotify recommendations.** Spotify blocked `/recommendations`, `/related-artists`, audio
  features and audio analysis for apps created after 27 Nov 2024. Since Feb 2026, a Development Mode
  app also needs a Premium owner and is limited to 5 users. Spotify is not a usable data source for a
  public app.
- **No LLM-only picks.** Asking an LLM to "suggest similar songs" produces tracks that don't exist
  and drifts toward the most popular songs. An LLM can write the explanations later, but it never
  chooses the tracks.
- **Few API keys, free tiers, cache everything.** Similarity data changes slowly, so we cache it
  heavily in Postgres.

## Data sources

| Source | Used for | Auth | Role |
|---|---|---|---|
| **Deezer API** | Search to resolve the user's input to a real track; ISRC, artwork, 30s preview; related artists | none | Resolution and fallback candidates |
| **Last.fm API** | `track.getSimilar` (similarity from what people actually listen to together), `artist.getSimilar`, top tags, listener counts | API key | **Main source of candidates** |
| **ListenBrainz Labs** | similar-recordings (open data, MBID based) | none | Second candidate source and fallback for obscure songs |
| **ReccoBeats** *(phase 3, unverified)* | Spotify-style audio features (energy, valence, tempo) | none? | Optional "sound" re-ranking |

All of them sit behind one interface in `src/lib/sources/`, so the engine doesn't care which source
answered:

```ts
type Candidate = { isrc?: string; title: string; artist: string; source: SourceId; seedId: string; score: number /* 0..1 */ };
interface SimilaritySource { similarTracks(seed: ResolvedTrack, limit: number): Promise<Candidate[]> }
```

## The pipeline

```
3 inputs → resolve → profile seeds → pick strategy → generate candidates → score → diversify → playlist
```

### 1. Resolve the seeds
Deezer search runs as the user types, and they pick from real matches. Each seed gets an ISRC,
artist, tags (from Last.fm) and, when available, an MBID (ISRC → MusicBrainz). A seed that can't be
resolved is rejected in the UI. We never guess.

### 2. Profile the seeds (this decides the method)
Compute how similar each **pair of seeds** is, using three signals:
- **Tag similarity**: cosine similarity of their Last.fm tag vectors (IDF weighted, so broad tags
  like "rock" count for less than specific ones like "shoegaze").
- **Artist link**: whether one seed's artist appears in the other's `artist.getSimilar` list.
- **Data density**: how many similar tracks each seed returns. Obscure tracks return few.

### 3. Pick the strategy

This is how the engine chooses the method:

| Seed profile | Example | Strategy |
|---|---|---|
| **Cohesive**: all 3 pairs similar (tag cosine ≥ ~0.5) | three indie-folk songs | **Intersection**: rank highest the tracks that are similar to *several* seeds. The result is a tight, focused playlist. |
| **Two plus an outlier**: one close pair and one far-away seed | 2× lo-fi hip-hop + 1 metal | **Weighted blend**: about 2/3 of the slots come from the pair's intersection and 1/3 from the outlier. We also look for "bridge" tracks that score well on both sides. |
| **Divergent**: all pairs far apart | jazz, k-pop, drum & bass | **Round-robin clusters**: each seed fills about 1/3 of the playlist. Tracks are interleaved and ordered smoothly (by tag similarity) so the jumps between genres feel less abrupt. |
| **Sparse seed**: fewer than ~10 track-level results | an obscure B-side | **Fallback ladder** for that seed: track-level → ListenBrainz → artist-level (similar artists' top tracks) → tag-level (top tracks for its most specific tags). |

The thresholds start as constants in `src/lib/reco/config.ts` and get tuned by the evaluation below.
Divergent seeds are the edge case that most naive "average the seeds" approaches get wrong. For three
very different songs, averaging lands in a middle ground that matches none of them.

### 4. Generate candidates
For each seed, gather about 100 candidates from every available source in parallel. Merge them by
ISRC, or by normalized `artist + title` when there's no ISRC. Normalizing strips
"(Remastered 2011)", "- Live" and "feat. X".

### 5. Score
For each candidate *c*:

```
score(c) = w1·fused_similarity     // reciprocal rank fusion across sources × seeds
         + w2·seed_coverage        // how many seeds produced c (the core of Intersection)
         + w3·tag_fit              // cosine(c.tags, seed tag centroid of c's cluster)
         + w4·sound_fit            // phase 3: audio feature distance, when seeds are cohesive
         − w5·popularity_penalty   // log(listeners): favours *discovery* over hits
```

- **Reciprocal Rank Fusion** combines sources without having to calibrate their scores against each
  other: `Σ 1/(60 + rank)`.
- The **popularity penalty** is what makes this *finding new music* rather than "here are the hits
  you already know". It becomes a user-facing "familiar ↔ deep cuts" slider later.

### 6. Diversify and build the playlist
- **MMR (Maximal Marginal Relevance)** re-ranking, so the playlist isn't 25 near-identical songs.
- **No more than 2 tracks per artist.** The seed artists themselves are capped at 1 (or excluded,
  which is a setting).
- Remove the seeds and their alternate versions.
- Each track's explanation comes from the seeds and sources that produced it.

## Storage (Postgres)
- `source_cache(key, payload jsonb, fetched_at)`: cached API responses with a TTL of about 30 days
  for similarity data. This keeps us well under rate limits (Last.fm asks for about 5 req/s or less).
- `playlists(id, seeds, strategy, tracks jsonb, created_at)`: a shareable `/p/[id]` URL.
- `feedback(playlist_id, track_key, vote)`: 👍/👎 votes used to tune the weights.

## Evaluation (how we know it works)
- **Leave-one-out test (offline):** take real cohesive playlists. Feed in 3 tracks and measure the
  recall@25 of the remaining tracks. Run this with each strategy and source switched off in turn, to
  prove each piece actually helps.
- **Unit tests:** the strategy selector, normalization/dedupe, RRF, MMR and artist caps are all pure
  functions in `src/lib/reco/` with co-located vitest tests. Sources are mocked with recorded fixtures.
- **Online:** the 👍/👎 rate per strategy.

## Phases
1. **MVP:** Deezer resolve + Last.fm `track.getSimilar` + the Intersection strategy + RRF, artist cap,
   dedupe. No DB, in-memory cache only.
2. **Strategies:** tag profiling, the strategy selector (blend/round-robin), the fallback ladder,
   ListenBrainz, the Postgres cache and shareable playlists.
3. **Quality:** the popularity slider, MMR, ReccoBeats audio features (after we check its terms and
   reliability), the feedback loop, and LLM-written explanations (optional).

## Decisions
- **Playlist output: previews and links** (decided 2026-12-15). Each track gets a 30s Deezer preview
  and plain links to open it in Spotify, Apple Music and YouTube Music. A "Copy track list" button
  supports import tools such as Soundiiz/TuneMyMusic. There is no Spotify export in v1, because the
  Dev Mode 5-user cap makes it unusable for a public app. It may come back later as a personal-use
  feature.

## Open questions
- Are you OK registering a **Last.fm API key**? It's free and it's the backbone of the engine.
- **Default length** (25?) and the default **familiar ↔ deep cuts** setting.

## Packages to add (proposed, not installed)
- None for the MVP: we use native `fetch`, and `zod` is the only candidate, to validate API responses.
- Phase 2: a Postgres client. This needs an ADR per AGENTS.md (`postgres` vs `pg` vs an ORM).
