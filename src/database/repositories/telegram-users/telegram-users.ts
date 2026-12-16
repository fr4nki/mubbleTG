import type { Database } from '../../types.ts';
import { MAX_WAITING_REQUESTS } from './constants.ts';
import { toTelegramUser } from './helpers.ts';
import type { TelegramUserRow, TelegramUsersRepository } from './types.ts';

export const createTelegramUsersRepository = (database: Database): TelegramUsersRepository => {
  const selectAll = database.prepare(
    'SELECT * FROM telegram_users ORDER BY created_at, telegram_id',
  );
  const selectOne = database.prepare('SELECT * FROM telegram_users WHERE telegram_id = ?');
  const upsertAllowed = database.prepare(
    `INSERT INTO telegram_users (telegram_id, name, status) VALUES (?, ?, 'allowed')
     ON CONFLICT (telegram_id) DO UPDATE SET name = excluded.name, status = 'allowed'
     RETURNING *`,
  );
  const updateName = database.prepare('UPDATE telegram_users SET name = ? WHERE telegram_id = ?');
  const updateStatus = database.prepare(
    'UPDATE telegram_users SET status = ? WHERE telegram_id = ?',
  );
  const insertWaiting = database.prepare(
    `INSERT INTO telegram_users (telegram_id, name, username, status) VALUES (?, ?, ?, 'waiting')`,
  );
  const selectWaitingCount = database.prepare(
    `SELECT COUNT(*) AS count FROM telegram_users WHERE status = 'waiting'`,
  );
  const remove = database.prepare('DELETE FROM telegram_users WHERE telegram_id = ?');

  const countWaiting = () => (selectWaitingCount.get() as { count: number }).count;

  return {
    list() {
      return (selectAll.all() as TelegramUserRow[]).map(toTelegramUser);
    },

    get(telegramId) {
      const row = selectOne.get(telegramId) as TelegramUserRow | undefined;
      return row && toTelegramUser(row);
    },

    save({ telegramId, name }) {
      return toTelegramUser(upsertAllowed.get(telegramId, name) as TelegramUserRow);
    },

    rename(telegramId, name) {
      updateName.run(name, telegramId);
    },

    setStatus(telegramId, status) {
      updateStatus.run(status, telegramId);
    },

    request({ telegramId, name, username }) {
      if (selectOne.get(telegramId)) return 'known';
      if (countWaiting() >= MAX_WAITING_REQUESTS) return 'full';
      insertWaiting.run(telegramId, name, username ?? null);
      return 'recorded';
    },

    countWaiting,

    remove(telegramId) {
      return Number(remove.run(telegramId).changes) > 0;
    },

    isAllowed(telegramId) {
      return (selectOne.get(telegramId) as TelegramUserRow | undefined)?.status === 'allowed';
    },
  };
};
