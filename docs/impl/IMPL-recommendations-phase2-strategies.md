# IMPL: Recommendation engine, Phase 2a: strategies and fallback

Plan: [PLAN-recommendations.md](../plans/PLAN-recommendations.md) · 2026-12-15

Triggered by a real test: Pinegrove "Need 2" + Kanye West "Flashing Lights" + Kendrick Lamar
"PRIDE.". It first crashed, and after the crash fix it produced a playlist where Pinegrove had no
influence at all.

## What shipped
- **Every recording is tried** (`recordingsByIsrc`). An ISRC often maps to several MusicBrainz
  recordings, returned in no fixed order, and listening data usually sits on only one of them
  ("PRIDE.": one has 91 similar songs, the other 0). Before this fix the result depended on which one
  MusicBrainz happened to return first.
- **Artist-level fallback** (`artistLevel` in `src/server/playlist.ts`). When a seed has fewer than
  10 similar songs, we take its top 12 LB similar artists, resolve them on Deezer, then take 2 top
  tracks each, interleaved so every artist's best track comes before anyone's second. If LB gives
  fewer than 3 artists, we top up with Deezer related artists. Fallback tracks already carry their
  previews, so hydration skips them.
- **Strategy selector** (`src/lib/reco/strategy.ts`). Seeds are grouped by shared listeners (see the
  plan, §2), then: 1 group → intersection, a pair plus 1 → blend (17/8 slots), 3 groups →
  round-robin (9/8/8). Each group is fused separately, and `selectInterleaved` takes from whichever
  queue is furthest behind its quota, with dedupe and artist caps applied across all queues.
- **A strategy sentence on the page**, e.g. "“Need 2” has a different crowd from…".

## Verified live (dev server, 2026-12-15)
| Seeds | Strategy | Split | Previews |
|---|---|---|---|
| Need 2 / Flashing Lights / PRIDE. | blend | 17 hip-hop / 8 Pinegrove (artist fallback: Car Seat Headrest, Mitski, Big Thief…) | 24/25 |
| Weird Fishes / Where Is My Mind? / Alison | intersection | n/a | 25/25 |
| So What / Dynamite / Watercolour | round-robin | 9 / 8 / 8 (Miles Davis via artist fallback) | 25/25 |

101 vitest tests pass.

## Bugs found along the way
- ListenBrainz rows with all fields null broke the response check. Those rows are now skipped.
- Deezer's `artist:"…"` field search returns nothing for many well-known artists (Mitski,
  Radiohead…). `findArtist` now uses plain search and matches on the normalised name.
- A short fallback list linked to an unrelated seed on 2 shared big names (0.17 overlap). Linking
  now also needs at least 3 shared artists.
- Non-JSON upstream responses (HTML error pages) now raise `UpstreamError` rather than a raw
  `SyntaxError`.

## Known gaps
- Some tracks just aren't findable on Deezer (e.g. Tyler, The Creator "See You Again" only
  returns karaoke versions). They keep their links but have no preview.
- Still to do in Phase 2: the Postgres cache and stored playlists (needs an ADR).
- Results still lean toward popular songs. The popularity penalty is Phase 3.
