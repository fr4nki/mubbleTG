import { createAdminsService } from '../../../../auth/index.ts';
import { createRepositories } from '../../../../database/index.ts';
import { createTestDatabase } from '../../../../database/tests/test-database.ts';
import { createLogger } from '../../../../logger/index.ts';
import type { DirectoryCheck, TorrentClientSettings } from '../../../../torrent-client/index.ts';
import { historyDependencies } from '../../../tests/history-dependencies.ts';
import { createApp } from '../../../web.ts';

export const ORIGIN = 'http://mubble.test';

export const CLIENT: TorrentClientSettings = {
  type: 'transmission',
  url: 'http://transmission.test:9091/transmission/rpc',
};

export const PATHS = ['/media/movies', '/media/tv', '/media/music'];

type Setup = {
  client?: TorrentClientSettings;
  checkDirectory?: (client: TorrentClientSettings, path: string) => Promise<DirectoryCheck>;
};

export const setupDestinationsApp = ({ client, checkDirectory }: Setup = {}) => {
  const repositories = createRepositories(createTestDatabase(), createLogger('silent'));
  repositories.destinations.sync(PATHS);
  if (client) repositories.settings.set('torrentClient', client);
  const checks: { client: TorrentClientSettings; path: string }[] = [];

  const app = createApp({
    publicOrigin: ORIGIN,
    logger: createLogger('silent'),
    authService: undefined,
    cookieSecure: false,
    settings: repositories.settings,
    onBotTokenChanged: () => {},
    destinations: repositories.destinations,
    checkDirectory: async (checkedClient, path) => {
      checks.push({ client: checkedClient, path });
      return checkDirectory
        ? checkDirectory(checkedClient, path)
        : { exists: true, freeSpace: undefined };
    },
    telegramUsers: repositories.telegramUsers,
    ...historyDependencies(repositories),
    sendMessage: async () => ({ ok: true }),
    adminsService: createAdminsService({
      admins: repositories.admins,
      sessions: repositories.sessions,
    }),
    getBotInfo: async () => ({ ok: false, reason: 'unreachable' }),
    checkTorrentClient: async () => {
      throw new Error('not used in destinations tests');
    },
  });

  const idOf = (path: string) => {
    const destination = repositories.destinations.list().find((item) => item.path === path);
    if (!destination) throw new Error(`No destination for ${path}`);
    return destination.id;
  };

  return { app, destinations: repositories.destinations, checks, idOf };
};

type App = ReturnType<typeof setupDestinationsApp>['app'];

export const post = (app: App, path: string, fields: Record<string, string> = {}) =>
  app.request(path, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: { Origin: ORIGIN },
  });

export const get = async (app: App, path: string) => (await app.request(path)).text();
