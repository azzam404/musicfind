# IMPL: Recommendation engine, Phase 1

Plan: [PLAN-recommendations.md](../plans/PLAN-recommendations.md) · 2026-12-15

## What shipped
- **Flow:** `/` lets you pick 3 songs (Deezer search via `GET /api/search`). That sends you to
  `/playlist?seeds=a,b,c`, which shows 25 tracks with a 30s preview, Spotify/Apple Music/YouTube Music
  links, a "because you picked…" reason, and a "Copy track list" button. The URL is shareable.
- **Engine** (`src/server/playlist.ts`): Deezer seed → MusicBrainz MBID (by ISRC, falling back to a
  search) → ListenBrainz Labs similar-recordings per seed → `fuseCandidates` (merge versions,
  coverage first, then RRF) → `selectTracks` (drop seeds, cap 2 per artist and 1 per seed artist) →
  Deezer hydration (concurrency 5).
- **Caching:** Next's data cache through `fetch(..., { next: { revalidate } })`. MusicBrainz and
  ListenBrainz are cached for 30 days. Deezer is cached for 1h because preview URLs are signed and
  expire after about 12h. There's no database yet.
- **Resilience:** zod validates every upstream response. Retries with backoff on 429/5xx. Deezer's
  "200 with an error object" is handled. MusicBrainz is throttled to 1 request per 1.1s per process.
  A failed hydration keeps the track (links only). A seed we can't match or one with sparse data adds
  a note to the page.

## Deviations from the plan
- `findTrack` tries Deezer's field search (`artist:"" track:""`) first, then a plain search, because
  the field search missed well-known tracks such as Pixies "Debaser". That took previews from 23/25 to
  25/25 in the live test.
- The orchestration lives in `src/server/` (it does IO). The pure ranking logic is in `src/lib/reco/`.

## Verified
- 65 vitest tests (pure logic, sources against recorded fixtures, engine with fake dependencies),
  typecheck, lint and build.
- Live end to end with agent-browser: Radiohead / Pixies / Slowdive seeds gave 25 tracks in about 6s
  (cold cache) and 25/25 previews. Checked in light and dark mode, at desktop and 390px widths.

## Known gaps (later phases)
- The results lean toward well-known songs (The Smiths, Arctic Monkeys). The **popularity penalty**
  (Phase 3) is the fix.
- Only the Intersection strategy for now. Divergent seeds currently interleave through RRF, which
  works, but they don't get their own split yet (Phase 2).
- The MusicBrainz throttle is per process. On serverless with many instances, the cache does most of
  the protecting.
- Set `APP_USER_AGENT` with a contact address before deploying (MusicBrainz policy).
