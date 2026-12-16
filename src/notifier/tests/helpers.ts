import { createMoveMenus } from '../../bot/index.ts';
import { createRepositories } from '../../database/index.ts';
import { createTestDatabase } from '../../database/tests/test-database.ts';
import { createLogger } from '../../logger/index.ts';
import { createCaptureLogger } from '../../logger/tests/capture-logger.ts';
import type {
  EditMessageOptions,
  SendMessageOptions,
  SendMessageResult,
} from '../../telegram/index.ts';
import type { TorrentClient, TorrentStatus } from '../../torrent-client/index.ts';
import { createNotifier } from '../notifier.ts';

export const TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
export const HASH = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';
export const USER_ID = 42;

export const status = (fields: Partial<TorrentStatus> = {}): TorrentStatus => ({
  hash: HASH,
  name: 'Some Movie',
  state: 'downloading',
  progress: 0.5,
  downloadSpeed: 0,
  eta: undefined,
  downloadDir: '/data/Movies',
  errorMessage: undefined,
  ...fields,
});

type Setup = {
  configured?: boolean;
  sendResult?: SendMessageResult;
};

export const setupNotifier = ({ configured = true, sendResult = { ok: true } }: Setup = {}) => {
  const repositories = createRepositories(createTestDatabase(), createLogger('silent'));
  const { logger, entries } = createCaptureLogger();
  repositories.destinations.sync(['/data/Movies']);
  const [movies] = repositories.destinations.list();
  repositories.telegramUsers.save({ telegramId: USER_ID, name: 'Anton' });
  if (configured) {
    repositories.settings.set('telegramBotToken', TOKEN);
    repositories.settings.set('torrentClient', { type: 'transmission', url: 'http://t.test/rpc' });
  }
  repositories.history.record({
    hash: HASH,
    name: 'Some Movie',
    destinationId: movies?.id,
    downloadDir: '/data/Movies',
    telegramId: USER_ID,
    chatId: USER_ID,
    messageId: 11,
  });

  // What the torrent client reports; tests change it between rounds.
  const client = {
    statuses: [status()],
    requests: 0,
    fails: false,
    slow: undefined as Promise<void> | undefined,
  };
  const torrentClient = {
    getTorrents: async (hashes: string[]) => {
      client.requests += 1;
      await client.slow;
      if (client.fails) throw new Error('unreachable');
      return client.statuses.filter((item) => hashes.includes(item.hash));
    },
  } as TorrentClient;

  const sent: { chatId: number; text: string; options?: SendMessageOptions }[] = [];
  const edits: { chatId: number; messageId: number; text: string; options?: EditMessageOptions }[] =
    [];
  const moveMenus = createMoveMenus();
  const notifier = createNotifier({
    ...repositories,
    moveMenus,
    createTorrentClient: () => torrentClient,
    sendMessage: async (_token, chatId, text, options) => {
      sent.push({ chatId, text, options });
      return sendResult;
    },
    editMessage: async (_token, chatId, messageId, text, options) => {
      edits.push({ chatId, messageId, text, options });
      return { ok: true };
    },
    logger,
  });

  return { notifier, repositories, client, sent, edits, moveMenus, logs: entries };
};
