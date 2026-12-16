import { createAdminsService } from '../../../../auth/index.ts';
import { createRepositories } from '../../../../database/index.ts';
import { createTestDatabase } from '../../../../database/tests/test-database.ts';
import { createLogger } from '../../../../logger/index.ts';
import type { ClientInfo, TorrentClientSettings } from '../../../../torrent-client/index.ts';
import { historyDependencies } from '../../../tests/history-dependencies.ts';
import { createApp } from '../../../web.ts';

export const ORIGIN = 'http://mubble.test';

export const VALID_TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwxyz';

type Stubs = {
  botAccepts?: boolean;
  checkTorrentClient?: (settings: TorrentClientSettings) => Promise<ClientInfo>;
};

export const setupConnectionsApp = ({ botAccepts = true, checkTorrentClient }: Stubs = {}) => {
  const repositories = createRepositories(createTestDatabase(), createLogger('silent'));
  const botCalls: string[] = [];
  const clientChecks: TorrentClientSettings[] = [];
  let botRestarts = 0;

  const app = createApp({
    publicOrigin: ORIGIN,
    logger: createLogger('silent'),
    authService: undefined,
    cookieSecure: false,
    settings: repositories.settings,
    onBotTokenChanged: () => {
      botRestarts += 1;
    },
    telegramUsers: repositories.telegramUsers,
    ...historyDependencies(repositories),
    destinations: repositories.destinations,
    checkDirectory: async () => ({ exists: true, freeSpace: undefined }),
    sendMessage: async () => ({ ok: true }),
    adminsService: createAdminsService({
      admins: repositories.admins,
      sessions: repositories.sessions,
    }),
    getBotInfo: async (token) => {
      botCalls.push(token);
      return botAccepts ? { ok: true, username: 'mubble_bot' } : { ok: false, reason: 'invalid' };
    },
    checkTorrentClient: async (settings) => {
      clientChecks.push(settings);
      return checkTorrentClient
        ? checkTorrentClient(settings)
        : { client: 'transmission', version: '4.1.5' };
    },
  });

  return {
    app,
    settings: repositories.settings,
    botCalls,
    clientChecks,
    get botRestarts() {
      return botRestarts;
    },
  };
};

export const post = (
  app: ReturnType<typeof setupConnectionsApp>['app'],
  path: string,
  fields: Record<string, string> = {},
) =>
  app.request(path, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: { Origin: ORIGIN },
  });
