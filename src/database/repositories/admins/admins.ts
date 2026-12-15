import { runInTransaction } from '../../helpers/index.ts';
import type { Database } from '../../types.ts';
import { toAdmin } from './helpers.ts';
import type { AdminRow, AdminsRepository } from './types.ts';

export const createAdminsRepository = (database: Database): AdminsRepository => {
  const selectAll = database.prepare(
    'SELECT * FROM admins ORDER BY is_env DESC, created_at, username',
  );
  const selectOne = database.prepare('SELECT * FROM admins WHERE username = ?');
  const insert = database.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)');
  // `is_env = 0` in both statements: the env admin is managed only through env, even if a caller forgets.
  const updatePassword = database.prepare(
    'UPDATE admins SET password_hash = ? WHERE username = ? AND is_env = 0',
  );
  const remove = database.prepare('DELETE FROM admins WHERE username = ? AND is_env = 0');
  const removeOtherEnvAdmins = database.prepare(
    'DELETE FROM admins WHERE is_env = 1 AND username <> ?',
  );
  const upsertEnvAdmin = database.prepare(
    `INSERT INTO admins (username, password_hash, is_env) VALUES (?, ?, 1)
     ON CONFLICT (username) DO UPDATE SET password_hash = excluded.password_hash, is_env = 1`,
  );
  const removeSessions = database.prepare('DELETE FROM sessions WHERE username = ?');

  const get = (username: string) => {
    const row = selectOne.get(username) as AdminRow | undefined;
    return row && toAdmin(row);
  };

  return {
    list() {
      return (selectAll.all() as AdminRow[]).map(toAdmin);
    },

    get,

    create(username, passwordHash) {
      insert.run(username, passwordHash);
    },

    updatePassword(username, passwordHash) {
      return Number(updatePassword.run(passwordHash, username).changes) > 0;
    },

    remove(username) {
      return Number(remove.run(username).changes) > 0;
    },

    // The env admin is the recovery path: a new hash in env revokes every session of that admin,
    // and a renamed env admin removes the old one.
    syncEnvAdmin(username, passwordHash) {
      runInTransaction(database, () => {
        const previous = get(username);
        removeOtherEnvAdmins.run(username);
        upsertEnvAdmin.run(username, passwordHash);
        if (previous && previous.passwordHash !== passwordHash) removeSessions.run(username);
      });
    },
  };
};
