import type { Database } from '../../types.ts';
import { toOpenEntry } from './helpers.ts';
import type { HistoryRepository, HistoryRow } from './types.ts';

export const createHistoryRepository = (database: Database): HistoryRepository => {
  const insert = database.prepare(
    `INSERT INTO history (hash, name, destination_id, download_dir, telegram_id, chat_id, message_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const updateLocation = database.prepare(
    'UPDATE history SET destination_id = ?, download_dir = ? WHERE hash = ?',
  );
  const selectOpen = database.prepare(
    'SELECT * FROM history WHERE closed_at IS NULL ORDER BY added_at, id',
  );
  const closeOpen = database.prepare(
    `UPDATE history SET closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE hash = ? AND closed_at IS NULL`,
  );
  const updateReportedError = database.prepare(
    'UPDATE history SET reported_error = ? WHERE hash = ? AND closed_at IS NULL',
  );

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

    open() {
      return (selectOpen.all() as HistoryRow[]).map(toOpenEntry);
    },

    close(hash) {
      closeOpen.run(hash);
    },

    setReportedError(hash, error) {
      updateReportedError.run(error ?? null, hash);
    },
  };
};
