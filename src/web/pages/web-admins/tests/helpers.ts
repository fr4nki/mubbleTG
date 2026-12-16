import { createAdminsService, hashPassword, initAuth } from '../../../../auth/index.ts';
import { createRepositories } from '../../../../database/index.ts';
import { createTestDatabase } from '../../../../database/tests/test-database.ts';
import { createLogger } from '../../../../logger/index.ts';
import { historyDependencies } from '../../../tests/history-dependencies.ts';
import { createApp } from '../../../web.ts';

export const ORIGIN = 'http://mubble.test';

export const setupWebAdminsApp = async ({ authEnabled = true } = {}) => {
  const logger = createLogger('silent');
  const repositories = createRepositories(createTestDatabase(), logger);
  const deps = { admins: repositories.admins, sessions: repositories.sessions };
  const authService = initAuth({
    ...deps,
    logger,
    config: authEnabled
      ? {
          enabled: true,
          adminUsername: 'anton',
          adminPasswordHash: await hashPassword('main-secret'),
        }
      : { enabled: false },
  });
  const app = createApp({
    publicOrigin: ORIGIN,
    logger: createLogger('silent'),
    authService,
    cookieSecure: false,
    settings: repositories.settings,
    onBotTokenChanged: () => {},
    telegramUsers: repositories.telegramUsers,
    ...historyDependencies(repositories),
    destinations: repositories.destinations,
    checkDirectory: async () => ({ exists: true, freeSpace: undefined }),
    sendMessage: async () => ({ ok: true }),
    getBotInfo: async () => ({ ok: false, reason: 'unreachable' }),
    checkTorrentClient: async () => {
      throw new Error('not used in admins tests');
    },
    adminsService: createAdminsService(deps),
  });
  return { app, repositories };
};

type App = Awaited<ReturnType<typeof setupWebAdminsApp>>['app'];

export const post = (app: App, path: string, fields: Record<string, string>, cookie = '') =>
  app.request(path, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: { Origin: ORIGIN, Cookie: cookie },
  });

export const loginAs = async (app: App, username: string, password: string): Promise<string> => {
  const response = await post(app, '/login', { username, password });
  return (response.headers.get('set-cookie') ?? '').split(';', 1)[0] ?? '';
};

export const page = async (app: App, cookie: string) =>
  (await app.request('/web-admins', { headers: { Cookie: cookie } })).text();

export const newAdmin = (username: string, password = 'bob-secret!') => ({
  username,
  password,
  passwordConfirm: password,
});
