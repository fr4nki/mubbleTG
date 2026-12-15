import type { TelegramUser, TelegramUserRow } from './types.ts';

export const toTelegramUser = (row: TelegramUserRow): TelegramUser => ({
  telegramId: row.telegram_id,
  name: row.name,
  createdAt: row.created_at,
});
