import { hashToken } from './helpers/index.ts';
import { hashPassword } from './password/index.ts';
import type { AdminsService, AdminsServiceDependencies } from './types.ts';

export const createAdminsService = ({
  admins,
  sessions,
}: AdminsServiceDependencies): AdminsService => ({
  list() {
    return admins.list().map(({ username, isEnv, createdAt }) => ({
      username,
      isMain: isEnv,
      createdAt,
    }));
  },

  async create(username, password) {
    if (admins.get(username)) return { ok: false, reason: 'exists' };
    admins.create(username, await hashPassword(password));
    return { ok: true };
  },

  async changePassword(username, password, currentToken) {
    const admin = admins.get(username);
    if (!admin) return { ok: false, reason: 'not-found' };
    if (admin.isEnv) return { ok: false, reason: 'main-admin' };

    admins.updatePassword(username, await hashPassword(password));
    sessions.removeForUser(username, currentToken && hashToken(currentToken));
    return { ok: true };
  },

  remove(username, currentUsername) {
    const admin = admins.get(username);
    if (!admin) return { ok: false, reason: 'not-found' };
    if (admin.isEnv) return { ok: false, reason: 'main-admin' };
    if (username === currentUsername) return { ok: false, reason: 'self' };

    admins.remove(username);
    return { ok: true };
  },
});
