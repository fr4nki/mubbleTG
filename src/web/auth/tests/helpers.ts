import { createAdminsService, hashPassword, initAuth } from '../../../auth/index.ts';
import { createRepositories } from '../../../database/index.ts';
import { createTestDatabase } from '../../../database/tests/test-database.ts';
import { createLogger } from '../../../logger/index.ts';
import { historyDependencies } from '../../tests/history-dependencies.ts';
import { createApp } from '../../web.ts';

export const ORIGIN = 'http://mubble.test';

export const setupApp = async ({ enabled = true, cookieSecure = false } = {}) => {
  const logger = createLogger('silent');
  const repositories = createRepositories(createTestDatabase(), logger);
  const authService = initAuth({
    config: enabled
      ? { enabled: true, adminUsername: 'anton', adminPasswordHash: await hashPassword('secret') }
      : { enabled: false },
    admins: repositories.admins,
    sessions: repositories.sessions,
    logger,
  });
  return createApp({
    publicOrigin: ORIGIN,
    logger: createLogger('silent'),
    authService,
    cookieSecure,
    settings: repositories.settings,
    onBotTokenChanged: () => {},
    telegramUsers: repositories.telegramUsers,
    ...historyDependencies(repositories),
    destinations: repositories.destinations,
    checkDirectory: async () => ({ exists: true, freeSpace: undefined }),
    sendMessage: async () => ({ ok: true }),
    adminsService: createAdminsService({
      admins: repositories.admins,
      sessions: repositories.sessions,
    }),
    getBotInfo: async () => ({ ok: false, reason: 'unreachable' }),
    checkTorrentClient: async () => {
      throw new Error('not used in auth tests');
    },
  });
};

type App = Awaited<ReturnType<typeof setupApp>>;

export const post = (
  app: App,
  path: string,
  fields: Record<string, string> = {},
  headers: Record<string, string> = {},
) =>
  app.request(path, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: { Origin: ORIGIN, ...headers },
  });

export const sessionCookie = (response: Response): string =>
  (response.headers.get('set-cookie') ?? '').split(';', 1)[0] ?? '';
