-- Stored playlists, shared at /p/[id]. The id is a hash of the playlist's content.
create table if not exists playlists (
  id text primary key,
  seed_ids bigint[] not null,
  strategy text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
