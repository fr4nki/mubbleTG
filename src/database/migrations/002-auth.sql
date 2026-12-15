ALTER TABLE users RENAME TO telegram_users;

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
