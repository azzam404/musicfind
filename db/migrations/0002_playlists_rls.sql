-- Supabase exposes tables in the public schema through its Data API (PostgREST). With RLS on and no
-- policies, that API can't read or write playlists. The app connects as the table owner, which
-- bypasses RLS, so it is unaffected. Harmless on plain Postgres.
alter table playlists enable row level security;
