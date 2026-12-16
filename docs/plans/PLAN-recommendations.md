# PLAN: Recommendation engine

Status: draft for review · 2026-12-15 (revised: Last.fm removed and replaced with free, keyless sources)

## Goal

The user enters **3 songs they like**, and musicfind returns a playlist of 25 songs they probably
don't know yet but will enjoy. Every track shows a short reason ("because you liked X and Y").

## Constraints that shape the design

- **No Spotify recommendations.** Spotify blocked `/recommendations`, `/related-artists`, audio
  features and audio analysis for apps created after 27 Nov 2024. Since Feb 2026, a Development Mode
  app also needs a Premium owner and is limited to 5 users.
- **No Last.fm.** Its API reportedly went paid for third-party apps on 1 Dec 2026, and commercial
  use always needed a separate agreement.
- **No LLM-only picks.** An LLM asked to "suggest similar songs" invents tracks and drifts toward hits.
  An LLM may write explanations later, but it never chooses the tracks.
- **Free sources that need no key, and cache everything.** Similarity data changes slowly, so we
  cache it in Postgres. That keeps us polite toward community-run APIs.

## Data sources (all tested live on 2026-12-15, none need an API key)

| Source | Endpoint(s) | Used for | Limits / risks |
|---|---|---|---|
| **Deezer API** | `/search/track`, `/track/{id}`, `/artist/{id}/related`, `/artist/{id}/top` | Turning what the user types into a real track; ISRC, artwork, **30s preview**, `rank` (popularity); related artists | Preview URLs are **signed and expire**, so we fetch them fresh and never cache them long-term |
| **MusicBrainz** | `/ws/2/isrc/{isrc}`, `/ws/2/recording/{mbid}?inc=tags+genres`, artist tags | ISRC → recording/artist MBID; **genres and tags** for seed profiling | **1 req/s**, needs a descriptive User-Agent, sometimes returns "busy" (retry with backoff) |
| **ListenBrainz Labs** | `labs.api.listenbrainz.org/similar-recordings/json`, `/similar-artists/json` | **Main source of candidates**: similarity from what people actually listen to together (100 results per seed, with scores) | It's a "labs" service, so it may change or start needing auth (other LB endpoints already do because of scrapers). Mitigation: a source interface, a fallback, and a cache. |
| **ListenBrainz API** | `POST /1/popularity/recording` | Listen and user counts for the "deep cuts" penalty | Batch the calls |

Smoke test: the seed "Radiohead – Weird Fishes/Arpeggi" returned Pixies, The Smiths, Arcade Fire,
Thom Yorke, Neutral Milk Hotel… The quality is good.

All sources sit behind one interface in `src/lib/sources/`, so the engine doesn't care which one
answered, and we can swap one out if a service changes:

```ts
type Candidate = { mbid?: string; isrc?: string; title: string; artist: string; source: SourceId; seedId: string; score: number /* 0..1 */ };
interface SimilaritySource { similarTracks(seed: ResolvedTrack, limit: number): Promise<Candidate[]> }
```

## The pipeline

```
3 inputs → resolve → profile seeds → pick strategy → generate candidates → score → diversify → hydrate → playlist
```

### 1. Resolve the seeds
Deezer search runs as the user types, and they pick from real matches. Each seed then goes ISRC →
MusicBrainz → recording MBID + artist MBID, plus genres and tags. If the ISRC isn't in MusicBrainz,
we fall back to a MusicBrainz search on artist + title. A seed that can't be resolved is flagged as
"limited data" and uses the Deezer-only fallback (see the ladder below).

### 2. Profile the seeds (this decides the method)
> **Revised 2026-12-15:** we measure shared *listeners* instead of comparing genre tags. It reuses
> data we already fetch, costs no extra 1 req/s MusicBrainz calls, and reflects how people actually
> listen. Tag profiling is deferred and may come back as a tie-breaker.

Two seeds are **linked** when either of these holds:
- **Shared crowd**: the artists in their similar lists (top 50) share at least 3 artists *and* an
  overlap coefficient of at least 0.10. Calibrated on live data: related pairs scored 0.13–0.38 with
  5 or more shared artists, unrelated pairs 0.00–0.05. The minimum count stops a short fallback list
  from linking on one or two big names.
- **Direct link**: one seed's artist appears in the other's similar list (e.g. Kendrick Lamar in
  "Flashing Lights"').

Links are transitive (A–B and B–C puts all three in one group). The number of groups decides the
strategy.

### 3. Pick the strategy

This is how the engine chooses the method:

| Seed profile | Example | Strategy |
|---|---|---|
| **Cohesive**: all 3 pairs similar (tag cosine ≥ ~0.5) | three indie-folk songs | **Intersection**: rank highest the tracks that are similar to *several* seeds. The result is a tight, focused playlist. |
| **Two plus an outlier**: one close pair and one far-away seed | 2× lo-fi hip-hop + 1 metal | **Weighted blend**: about 2/3 of the slots from the pair's intersection and 1/3 from the outlier, plus "bridge" tracks that score on both sides. |
| **Divergent**: all pairs far apart | jazz, k-pop, drum & bass | **Round-robin clusters**: each seed fills about 1/3, interleaved and smoothly ordered by tag similarity. |
| **Sparse seed**: fewer than ~10 similar recordings | an obscure B-side | **Fallback ladder** for that seed: LB similar-recordings → LB similar-artists' top tracks → Deezer related artists' top tracks. |

The thresholds start as constants in `src/lib/reco/config.ts` and get tuned by the evaluation below.
Averaging three very different seeds lands in a middle ground that matches none of them. That's why
divergent seeds get their own strategy.

### 4. Generate candidates
For each seed, gather up to about 100 candidates from the available sources in parallel. Merge them by
recording MBID, then ISRC, then normalized `artist + title`. Normalizing strips "(Remastered 2011)",
"- Live" and "feat. X".

### 5. Score
For each candidate *c*:

```
score(c) = w1·fused_similarity     // reciprocal rank fusion across sources × seeds
         + w2·seed_coverage        // how many seeds produced c (the core of Intersection)
         + w3·tag_fit              // cosine(c.tags, seed tag centroid of c's cluster)
         − w4·popularity_penalty   // log(LB listen count, or Deezer rank): favours *discovery*
```

- **Reciprocal Rank Fusion** combines sources without having to calibrate their scores against each
  other: `Σ 1/(60 + rank)`.
- The **popularity penalty** is what makes this *finding new music*. It becomes a user-facing
  "familiar ↔ deep cuts" slider later.
- Tags are only fetched for the **top ~60 candidates after a first pass**, because of the MusicBrainz
  1 req/s limit and caching.

### 6. Diversify
- **MMR (Maximal Marginal Relevance)** re-ranking, so the playlist isn't 25 near-identical songs.
- **No more than 2 tracks per artist.** The seed artists themselves are capped at 1 (or excluded,
  which is a setting).
- Remove the seeds and their alternate versions.

### 7. Hydrate for display
Each final track is looked up on Deezer (by ISRC, falling back to a search) for artwork, a **fresh
30s preview URL** and a Deezer link. Tracks with no Deezer match keep their links but have no
preview.

## Playlist output (decided 2026-12-15): previews and links
Each track gets a 30s Deezer preview, plain links to open it in Spotify, Apple Music and YouTube
Music, and a "because you liked…" reason. A **"Copy track list"** button supports import tools such
as Soundiiz/TuneMyMusic. There is no Spotify export in v1.

## Storage (Postgres)
- ~~`source_cache`~~: not built. Next's fetch data cache already holds upstream responses with
  per-source TTLs (ADR-0001).
- `playlists(id, seed_ids, strategy, payload jsonb, created_at)`: a shareable `/p/[id]` URL. The id
  is a content hash, so a reload doesn't add a row. **Preview URLs are never stored**; they're
  fetched fresh by Deezer track id when the page opens.
- `feedback(playlist_id, track_key, vote)`: 👍/👎 votes used to tune the weights.

## Evaluation
- **Leave-one-out test (offline):** feed in 3 tracks from real cohesive playlists and measure the
  recall@25 of the rest. Switch each strategy and source off in turn to prove each one helps.
- **Unit tests:** the strategy selector, normalization/dedupe, RRF, MMR and artist caps are all pure
  functions in `src/lib/reco/` with vitest tests. Sources use recorded JSON fixtures (no network in
  tests).
- **Online:** the 👍/👎 rate per strategy.

## Phases
1. **MVP:** Deezer resolve + MusicBrainz MBID + LB similar-recordings + the Intersection strategy,
   RRF, artist cap, dedupe, Deezer hydration and the previews-and-links UI. In-memory cache only.
2. **Strategies:** ✅ the strategy selector (blend/round-robin), ✅ the fallback ladder (LB
   similar-artists, Deezer related), ✅ trying every MusicBrainz recording for a seed, ✅ stored
   playlists at `/p/[id]` ([ADR-0001](../adr/ADR-0001-postgres-client.md)). The Postgres
   `source_cache` was dropped: Next's fetch cache already covers it (see the ADR).
3. **Quality:** ✅ the familiar ↔ deep cuts setting (Deezer rank, not LB popularity; see
   [IMPL](../impl/IMPL-depth-setting.md)). Still to do: MMR, the feedback loop, and LLM-written
   explanations (optional).

## Playlist length (decided 2026-12-15): 25 tracks
`PLAYLIST_LENGTH = 25` in `src/lib/reco/config.ts`. The strategy slot splits (2/3 + 1/3 and the
round-robin thirds) are calculated from this number.

## Open questions
- ~~The default **familiar ↔ deep cuts** setting.~~ Defaulted to **Balanced** (leans slightly
  toward less-played songs); easy to change in `src/lib/reco/depth.ts`.
- Should the seed artists appear in the playlist at all (capped at 1), or be excluded?

## Packages to add (proposed, not installed)
- MVP: `zod` to validate external API responses (untrusted JSON). Everything else uses native
  `fetch`.
- Phase 2: ✅ `postgres` 4.2.0 (ADR-0001).
