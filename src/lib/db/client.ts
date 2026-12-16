import postgres from "postgres";

export type Db = postgres.Sql;

const globalForDb = globalThis as typeof globalThis & { musicfindDb?: Db };

/**
 * The shared connection pool, or null when DATABASE_URL isn't set (the database is optional:
 * without it playlists are still built, just not stored). Kept on globalThis so dev reloads
 * don't open a new pool each time.
 */
export function getDb(): Db | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  globalForDb.musicfindDb ??= postgres(url, {
    // Serverless: each instance keeps a small pool and lets idle connections go quickly.
    max: 3,
    idle_timeout: 20,
    // Transaction-mode poolers (Supabase on port 6543, PgBouncer) don't support prepared statements.
    prepare: false,
    onnotice: () => {},
  });
  return globalForDb.musicfindDb;
}
