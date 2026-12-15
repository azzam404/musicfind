# IMPL: Stored playlists (Phase 2b)

Plan: [PLAN-recommendations.md](../plans/PLAN-recommendations.md) · ADR: [ADR-0001](../adr/ADR-0001-postgres-client.md) · 2026-12-15

## What shipped
- **`postgres` 4.2.0** (pinned), with queries only in `src/lib/db/`. `getDb()` returns null when
  `DATABASE_URL` isn't set, and the app works without a database (no share link).
- **`playlists` table** (`db/migrations/0001_playlists.sql`), applied by `npm run db:migrate`, which
  reads `.env.local` and records applied files in `schema_migrations`.
- **Content-hash ids**: `playlistId()` hashes the seeds, strategy and track order into 12 url-safe
  characters. Reloading `/playlist?seeds=…` gives the same id, and `on conflict do nothing` keeps one row.
- **No expiring URLs stored**: `toStored()` drops `previewUrl`, and tracks now carry `deezerId`.
  `/p/[id]` loads the row (checked with zod), then `withFreshPreviews()` fetches new previews.
- **UI**: `PlaylistView` is shared by `/playlist` and `/p/[id]`. There's a "Copy share link" button
  above "Copy track list", plus a not-found page and an error page for `/p/[id]`.
- A failed save is logged and the playlist still shows, just without the link.

## Verified
- Unit tests: 108 pass. 3 more run against real Postgres when `TEST_DATABASE_URL` is set (a
  throwaway database: the test resets the table).
- Against a local PGlite server (scratchpad only, not a project dependency): migrations apply once
  and the second run is a no-op; the DB tests pass; on a production build, Need 2 / Flashing Lights /
  PRIDE. saved as `/p/jmAbuMo-n-yv`, a reload gave the same id, the stored row has 25 tracks and no
  preview URLs, the shared page served 24 fresh previews, and unknown or malformed ids return 404.

## To use it
Set `DATABASE_URL` in `.env.local` (any Postgres: local, Neon, Supabase…), then run
`npm run db:migrate`.
