import type { Database } from '../../types.ts';
import { toEntry, toOpenEntry } from './helpers.ts';
import type { HistoryListRow, HistoryRepository, HistoryRow } from './types.ts';

const ENTRY_SELECT = `
  SELECT h.id, h.hash, h.name, h.download_dir, h.telegram_id, h.added_at, h.closed_at, h.outcome,
         h.reported_error, d.label AS destination_label, d.icon AS destination_icon,
         u.name AS user_name
  FROM history h
  LEFT JOIN destinations d ON d.id = h.destination_id
  LEFT JOIN telegram_users u ON u.telegram_id = h.telegram_id`;

// Rows are only inserted when a torrent is added, so ids grow in the order of added_at.
const PRUNABLE = `closed_at IS NOT NULL
  AND id NOT IN (SELECT id FROM history ORDER BY id DESC LIMIT ?)`;

export const createHistoryRepository = (database: Database): HistoryRepository => {
  const insert = database.prepare(
    `INSERT INTO history (hash, name, destination_id, download_dir, telegram_id, chat_id, message_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const updateLocation = database.prepare(
    'UPDATE history SET destination_id = ?, download_dir = ? WHERE hash = ?',
  );
  const updateName = database.prepare(
    'UPDATE history SET name = ? WHERE hash = ? AND closed_at IS NULL',
  );
  const selectOpen = database.prepare(
    'SELECT * FROM history WHERE closed_at IS NULL ORDER BY added_at, id',
  );
  const closeOpen = database.prepare(
    `UPDATE history SET closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), outcome = ?
     WHERE hash = ? AND closed_at IS NULL`,
  );
  const updateReportedError = database.prepare(
    'UPDATE history SET reported_error = ? WHERE hash = ? AND closed_at IS NULL',
  );
  const selectPage = database.prepare(`${ENTRY_SELECT} WHERE h.id < ? ORDER BY h.id DESC LIMIT ?`);
  const selectByIds = database.prepare(
    `${ENTRY_SELECT} WHERE h.id IN (SELECT value FROM json_each(?)) ORDER BY h.id DESC`,
  );
  const selectCount = database.prepare('SELECT COUNT(*) AS count FROM history');
  const selectPrunable = database.prepare(
    `SELECT COUNT(*) AS count FROM history WHERE ${PRUNABLE}`,
  );
  const deletePrunable = database.prepare(`DELETE FROM history WHERE ${PRUNABLE}`);

  return {
    record({ hash, name, destinationId, downloadDir, telegramId, chatId, messageId }) {
      insert.run(
        hash,
        name,
        destinationId ?? null,
        downloadDir,
        telegramId,
        chatId,
        messageId ?? null,
      );
    },

    updateLocation(hash, { destinationId, downloadDir }) {
      updateLocation.run(destinationId ?? null, downloadDir, hash);
    },

    rename(hash, name) {
      updateName.run(name, hash);
    },

    open() {
      return (selectOpen.all() as HistoryRow[]).map(toOpenEntry);
    },

    close(hash, outcome) {
      closeOpen.run(outcome, hash);
    },

    setReportedError(hash, error) {
      updateReportedError.run(error ?? null, hash);
    },

    list({ before, limit }) {
      const rows = selectPage.all(before ?? Number.MAX_SAFE_INTEGER, limit) as HistoryListRow[];
      return rows.map(toEntry);
    },

    find(ids) {
      return (selectByIds.all(JSON.stringify(ids)) as HistoryListRow[]).map(toEntry);
    },

    count() {
      return (selectCount.get() as { count: number }).count;
    },

    countPrunable(keep) {
      return (selectPrunable.get(keep) as { count: number }).count;
    },

    prune(keep) {
      return Number(deletePrunable.run(keep).changes);
    },
  };
};
