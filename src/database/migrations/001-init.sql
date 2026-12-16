CREATE TABLE telegram_users (
  telegram_id INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL,
  -- The @username from Telegram, known only for someone who asked for access with /start.
  username    TEXT,
  status      TEXT    NOT NULL CHECK (status IN ('waiting', 'allowed', 'blocked')),
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

-- icon: an optional emoji shown before the label on the folder's Telegram button.
CREATE TABLE destinations (
  id       INTEGER PRIMARY KEY,
  label    TEXT    NOT NULL,
  icon     TEXT,
  path     TEXT    NOT NULL UNIQUE,
  position INTEGER NOT NULL
) STRICT;

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;

-- download_dir is a snapshot: the destination may be renamed or deleted later.
-- The completion notifier replies to message_id, watches rows until closed_at is set (finished or
-- removed from the client) and remembers the last error it reported.
CREATE TABLE history (
  id             INTEGER PRIMARY KEY,
  hash           TEXT    NOT NULL,
  name           TEXT    NOT NULL,
  destination_id INTEGER REFERENCES destinations (id) ON DELETE SET NULL,
  download_dir   TEXT    NOT NULL,
  telegram_id    INTEGER NOT NULL,
  chat_id        INTEGER NOT NULL,
  message_id     INTEGER,
  added_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  closed_at      TEXT,
  outcome        TEXT    CHECK (outcome IN ('downloaded', 'removed')),
  reported_error TEXT
) STRICT;

CREATE INDEX history_hash_idx ON history (hash);
CREATE INDEX history_open_idx ON history (closed_at) WHERE closed_at IS NULL;

CREATE TABLE admins (
  username      TEXT    PRIMARY KEY,
  password_hash TEXT    NOT NULL,
  is_env        INTEGER NOT NULL DEFAULT 0 CHECK (is_env IN (0, 1)),
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

-- token_hash is SHA-256 of the cookie token, so a leaked database file holds no usable sessions.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  username   TEXT NOT NULL REFERENCES admins (username) ON DELETE CASCADE ON UPDATE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL
) STRICT;

CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);
