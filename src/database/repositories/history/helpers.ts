import type { HistoryRow, OpenHistoryEntry } from './types.ts';

export const toOpenEntry = (row: HistoryRow): OpenHistoryEntry => ({
  hash: row.hash,
  name: row.name,
  destinationId: row.destination_id ?? undefined,
  downloadDir: row.download_dir,
  telegramId: row.telegram_id,
  chatId: row.chat_id,
  messageId: row.message_id ?? undefined,
  reportedError: row.reported_error ?? undefined,
});
