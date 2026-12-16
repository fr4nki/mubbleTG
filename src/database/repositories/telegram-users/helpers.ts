import type { TelegramUser, TelegramUserRow } from './types.ts';

export const toTelegramUser = (row: TelegramUserRow): TelegramUser => ({
  telegramId: row.telegram_id,
  name: row.name,
  username: row.username ?? undefined,
  status: row.status,
  createdAt: row.created_at,
});
