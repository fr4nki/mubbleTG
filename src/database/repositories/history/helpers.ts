import type { HistoryEntry, HistoryListRow, HistoryRow, OpenHistoryEntry } from './types.ts';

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

export const toEntry = (row: HistoryListRow): HistoryEntry => ({
  id: row.id,
  hash: row.hash,
  name: row.name,
  destination:
    row.destination_label === null
      ? undefined
      : { label: row.destination_label, icon: row.destination_icon ?? undefined },
  downloadDir: row.download_dir,
  telegramId: row.telegram_id,
  userName: row.user_name ?? undefined,
  addedAt: row.added_at,
  closedAt: row.closed_at ?? undefined,
  outcome: row.outcome ?? undefined,
  reportedError: row.reported_error ?? undefined,
});
