import type { Database } from '../../types.ts';
import { toTelegramUser } from './helpers.ts';
import type { TelegramUserRow, TelegramUsersRepository } from './types.ts';

export const createTelegramUsersRepository = (database: Database): TelegramUsersRepository => {
  const selectAll = database.prepare(
    'SELECT * FROM telegram_users ORDER BY created_at, telegram_id',
  );
  const selectOne = database.prepare('SELECT * FROM telegram_users WHERE telegram_id = ?');
  const upsert = database.prepare(
    `INSERT INTO telegram_users (telegram_id, name) VALUES (?, ?)
     ON CONFLICT (telegram_id) DO UPDATE SET name = excluded.name
     RETURNING *`,
  );
  const remove = database.prepare('DELETE FROM telegram_users WHERE telegram_id = ?');

  return {
    list() {
      return (selectAll.all() as TelegramUserRow[]).map(toTelegramUser);
    },

    get(telegramId) {
      const row = selectOne.get(telegramId) as TelegramUserRow | undefined;
      return row && toTelegramUser(row);
    },

    save({ telegramId, name }) {
      return toTelegramUser(upsert.get(telegramId, name) as TelegramUserRow);
    },

    remove(telegramId) {
      return Number(remove.run(telegramId).changes) > 0;
    },

    isAllowed(telegramId) {
      return selectOne.get(telegramId) !== undefined;
    },
  };
};
