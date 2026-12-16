# ADR-0001: Postgres client

Status: accepted · 2026-12-15

## Context
Phase 2 needs Postgres to store playlists so a result can be shared at a stable `/p/[id]` link.
AGENTS.md asks for an ADR before adding a database layer. The project has two tables for now
(`playlists`, and later `feedback`), and all queries are simple inserts and lookups by key.

## Options
| Option | For | Against |
|---|---|---|
| **`postgres`** (porsager) | No dependencies, tagged-template queries that are parameterised by construction, built-in pool, TypeScript types, works on Node and edge runtimes | Not the most common choice; no query builder |
| `pg` (node-postgres) | The most widely used driver | Callback-era API, needs `@types/pg`, string queries with `$1` placeholders are easy to get wrong |
| An ORM (Drizzle, Prisma) | Typed schema, migrations included | Another layer and generator to learn for two tables; Prisma adds a binary engine |

## Decision
Use **`postgres` 4.2.0**, pinned to an exact version. Queries live only in `src/lib/db/`. Rows read
back are checked with zod, like every other external input.

Migrations are plain SQL files in `db/migrations/`, applied in name order by
`scripts/migrate.mjs` (`npm run db:migrate`). The script records what it applied in
`schema_migrations`. It is small enough that a migration tool isn't worth adding yet.

## Scope: what is *not* stored in Postgres
The plan proposed a `source_cache` table for upstream responses. We are **not** building it: Next's
fetch data cache already caches every upstream response with a per-source TTL (30 days for
MusicBrainz/ListenBrainz, at most 1 hour for Deezer because of signed previews). A second cache would
duplicate that. We can revisit if the hosting platform's data cache proves too small.

## Consequences
- The database is optional. Without `DATABASE_URL` the app still builds playlists; it just doesn't
  offer a share link.
- Stored playlists never keep preview URLs (they expire after about 12 hours). They store the Deezer
  track id, and previews are fetched fresh when the playlist is opened.
- Row-level security is on for every table, with no policies (`0002_playlists_rls.sql`). Hosted
  Postgres like Supabase publishes the `public` schema through a REST API, and RLS shuts that door.
  The app connects as the table owner, which bypasses RLS.
