# IMPL: Familiar ↔ deep cuts (Phase 3a)

Plan: [PLAN-recommendations.md](../plans/PLAN-recommendations.md) · 2026-12-16

## What shipped
- **Three settings**: Familiar, Balanced (default) and Deep cuts. They're a radio group on the start
  page (`?depth=`), plus links on the playlist page that rebuild the same songs at another setting.
  Stored playlists record their setting; rows saved before it existed read as Balanced.
- **Pool, then choose** (`src/server/playlist.ts`):
  1. Each seed group picks 2× its quota on relevance alone (`POOL_FACTOR`).
  2. The pool is looked up on Deezer, which gives the preview, artwork and **rank**.
  3. `rerankByPopularity` scores each song as rrf × (1 − weight × p), where p runs from −1 (least
     played in the group) to +1 (most played) on a log scale of Deezer rank. The weights are
     familiar −0.4, balanced 0.25 and deep 0.85.
  4. The usual interleaving picks 25 with the per-artist caps.
- **Songs found through several seeds no longer always come first.** They still score higher,
  because each seed adds to their rrf, but Deep cuts can now push a shared hit down.
- `findTrack` now picks the **most-played** exact match, so the original release is chosen over
  mixtape or compilation copies (they had a misleadingly low rank, e.g. "Lose Yourself").

## Why Deezer rank and not ListenBrainz popularity
The first version used `POST /1/popularity/recording` (it works without auth). Live data showed two
problems, so it was removed:
- **A hit's listens are split across duplicate recording MBIDs**, so the one we hold can look
  obscure: "HUMBLE." had 15k users and an MGMT track had 231k.
- **ListenBrainz users lean toward indie and rock**, so hip-hop looked less popular than it is.
Artist-level popularity would avoid the first problem, but similar-recordings rows rarely carry
artist MBIDs. Deezer rank describes mainstream listening, and we already look up every track on
Deezer for previews.

## Verified live (Need 2 / Flashing Lights / PRIDE.)
- Familiar adds Creep, Karma Police, Ms. Jackson and One More Time.
- Deep cuts swaps those for Snail Mail, Vince Staples, Joey Bada$$, Kevin's Heart and Temptation.
  24/25 previews.
- 124 tests pass.

## Limits
- Deep cuts can only go as deep as the pool: it picks the less-played half of the 2× most relevant
  songs. A bigger pool means more Deezer lookups (their limit is about 50 requests per 5 seconds).
- Songs Deezer can't find have no rank, so they're treated as average. With Deep cuts that can put
  one near the top (e.g. "See You Again", which has no preview).
- Building a playlist does up to 50 Deezer lookups instead of 25. They're cached for 1 hour.
