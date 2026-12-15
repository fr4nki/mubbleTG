-- What the completion notifier needs: the bot message to reply to, when a torrent stopped being
-- watched (finished or removed), and the last error already reported. Rows added before this are
-- closed, so the first round doesn't announce everything that finished long ago.
ALTER TABLE history ADD COLUMN message_id INTEGER;
ALTER TABLE history ADD COLUMN closed_at TEXT;
ALTER TABLE history ADD COLUMN reported_error TEXT;

UPDATE history SET closed_at = added_at;

CREATE INDEX history_open_idx ON history (closed_at) WHERE closed_at IS NULL;
