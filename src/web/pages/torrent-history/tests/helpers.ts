import { createAdminsService } from '../../../../auth/index.ts';
import { createRepositories } from '../../../../database/index.ts';
import { createTestDatabase } from '../../../../database/tests/test-database.ts';
import { createLogger } from '../../../../logger/index.ts';
import type { TorrentStatus } from '../../../../torrent-client/index.ts';
import { historyDependencies } from '../../../tests/history-dependencies.ts';
import { createApp } from '../../../web.ts';

export const ORIGIN = 'http://mubble.test';

export const hashOf = (index: number) => index.toString(16).padStart(40, '0');

export const status = (index: number, fields: Partial<TorrentStatus> = {}): TorrentStatus => ({
  hash: hashOf(index),
  name: `Torrent ${index}`,
  state: 'downloading',
  progress: 0.42,
  downloadSpeed: 3 * 1024 * 1024,
  eta: 720,
  downloadDir: '/data/Movies',
  errorMessage: undefined,
  ...fields,
});

export const setupTorrentHistoryApp = ({ client = true } = {}) => {
  const database = createTestDatabase();
  const repositories = createRepositories(database, createLogger('silent'));
  repositories.destinations.sync(['/data/Movies']);
  if (client) {
    repositories.settings.set('torrentClient', { type: 'transmission', url: 'http://t.test/rpc' });
  }
  // What the torrent client reports; `null` makes it fail.
  const torrents = { statuses: [] as TorrentStatus[] | null, requests: [] as string[][] };

  const app = createApp({
    publicOrigin: ORIGIN,
    logger: createLogger('silent'),
    authService: undefined,
    cookieSecure: false,
    settings: repositories.settings,
    onBotTokenChanged: () => {},
    telegramUsers: repositories.telegramUsers,
    ...historyDependencies(repositories),
    getTorrents: async (_client, hashes) => {
      torrents.requests.push(hashes);
      if (torrents.statuses === null) throw new Error('Client is down');
      return torrents.statuses;
    },
    destinations: repositories.destinations,
    checkDirectory: async () => ({ exists: true, freeSpace: undefined }),
    sendMessage: async () => ({ ok: true }),
    adminsService: createAdminsService({
      admins: repositories.admins,
      sessions: repositories.sessions,
    }),
    getBotInfo: async () => ({ ok: false, reason: 'unreachable' }),
    checkTorrentClient: async () => {
      throw new Error('not used in History tests');
    },
  });

  // Entry `index` is torrent hashOf(index); with `closed`, it is already done.
  const add = (index: number, { closed }: { closed?: 'downloaded' | 'removed' } = {}) => {
    const [movies] = repositories.destinations.list();
    repositories.history.record({
      hash: hashOf(index),
      name: `Torrent ${index}`,
      destinationId: movies?.id,
      downloadDir: '/data/Movies',
      telegramId: 42,
      chatId: 42,
      messageId: 1,
    });
    if (closed) repositories.history.close(hashOf(index), closed);
  };

  return { app, repositories, database, torrents, add };
};

type App = ReturnType<typeof setupTorrentHistoryApp>['app'];

export const post = (app: App, path: string, fields: Record<string, string> = {}) =>
  app.request(path, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: { Origin: ORIGIN },
  });

export const page = async (app: App, path = '/torrent-history') => (await app.request(path)).text();

export const rowCount = (html: string) => (html.match(/<td class="history-name">/g) ?? []).length;
