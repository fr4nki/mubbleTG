CREATE TABLE users (
  telegram_id INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL,
  is_admin    INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE TABLE destinations (
  id       INTEGER PRIMARY KEY,
  label    TEXT    NOT NULL,
  path     TEXT    NOT NULL UNIQUE,
  position INTEGER NOT NULL
) STRICT;

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;

-- download_dir is a snapshot: the destination may be renamed or deleted later.
CREATE TABLE history (
  id             INTEGER PRIMARY KEY,
  hash           TEXT    NOT NULL,
  name           TEXT    NOT NULL,
  destination_id INTEGER REFERENCES destinations (id) ON DELETE SET NULL,
  download_dir   TEXT    NOT NULL,
  telegram_id    INTEGER NOT NULL,
  chat_id        INTEGER NOT NULL,
  added_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX history_hash_idx ON history (hash);
