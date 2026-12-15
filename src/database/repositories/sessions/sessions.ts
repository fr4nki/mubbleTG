import type { Database } from '../../types.ts';
import type { SessionsRepository } from './types.ts';

export const createSessionsRepository = (database: Database): SessionsRepository => {
  const insert = database.prepare(
    'INSERT INTO sessions (token_hash, username, expires_at) VALUES (?, ?, ?)',
  );
  const selectValid = database.prepare(
    'SELECT username FROM sessions WHERE token_hash = ? AND expires_at > ?',
  );
  const removeOne = database.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const removeExpired = database.prepare('DELETE FROM sessions WHERE expires_at <= ?');
  const removeForUser = database.prepare(
    'DELETE FROM sessions WHERE username = ? AND token_hash IS NOT ?',
  );

  return {
    create({ tokenHash, username, expiresAt }) {
      insert.run(tokenHash, username, expiresAt.toISOString());
    },

    findValid(tokenHash, now) {
      const row = selectValid.get(tokenHash, now.toISOString()) as { username: string } | undefined;
      return row && { username: row.username };
    },

    remove(tokenHash) {
      removeOne.run(tokenHash);
    },

    removeExpired(now) {
      return Number(removeExpired.run(now.toISOString()).changes);
    },

    removeForUser(username, exceptTokenHash) {
      removeForUser.run(username, exceptTokenHash ?? null);
    },
  };
};
