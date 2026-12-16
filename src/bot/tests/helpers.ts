import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { BotFullInfo, Message, Update } from 'grammy/types';
import { createRepositories } from '../../database/index.ts';
import { createTestDatabase } from '../../database/tests/test-database.ts';
import { createLogger } from '../../logger/index.ts';
import {
  type AddOptions,
  type AddResult,
  type TorrentClient,
  TorrentClientError,
  type TorrentClientSettings,
  type TorrentSource,
} from '../../torrent-client/index.ts';
import { createBot } from '../bot.ts';
import { createMoveMenus } from '../move-menus.ts';

export const TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
export const USER_ID = 42;
export const STRANGER_ID = 7;
// A 4 GB single-file torrent.
export const TORRENT_FILE = Buffer.from(
  'd4:infod6:lengthi4294967296e4:name5:movie6:pieces0:ee',
  'latin1',
);
export const MAGNET = 'magnet:?xt=urn:btih:c12fe1c06bba254a9dc9f519b335aa7c1367a88a&dn=Example';
export const CLIENT_DEFAULT_DIR = '/downloads/complete';
export const CLIENT: TorrentClientSettings = { type: 'transmission', url: 'http://t.test/rpc' };

const FILE_PATH = 'documents/file_0.torrent';
const BOT_USER = { id: 1, is_bot: true, first_name: 'mubble', username: 'mubble_bot' };
const BOT_INFO = { ...BOT_USER, can_join_groups: false } as BotFullInfo;

type ApiCall = { method: string; payload: Record<string, unknown> };
type Added = { source: TorrentSource; options: AddOptions };

type Setup = {
  client?: TorrentClientSettings;
  add?: (source: TorrentSource) => Promise<AddResult>;
  fileBody?: Buffer;
  // Folders the fake torrent client has; all configured ones by default.
  existing?: string[];
  // Free space the client reports per folder; none by default, like qBittorrent.
  freeSpace?: Record<string, number>;
  checkFails?: boolean;
  // The torrent was removed from the client before a move.
  gone?: boolean;
};

// Serves files at the Bot API download URL; every other Bot API call is answered in-process.
const startFileServer = async (body: Buffer) => {
  const server = createServer((request, response) => {
    if (request.url === `/file/bot${TOKEN}/${FILE_PATH}`) response.writeHead(200).end(body);
    else response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    apiRoot: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};

const fakeResult = (method: string, payload: Record<string, unknown>): unknown => {
  switch (method) {
    case 'sendMessage':
      return {
        message_id: 11,
        date: 0,
        chat: { id: USER_ID, type: 'private' },
        text: payload.text,
      };
    case 'getFile':
      return { file_id: payload.file_id, file_unique_id: 'unique', file_path: FILE_PATH };
    default:
      return true;
  }
};

export const setupBot = async ({
  client = CLIENT,
  add,
  fileBody = TORRENT_FILE,
  existing = ['/data/Movies', '/data/TvShows'],
  freeSpace = {},
  checkFails = false,
  gone = false,
}: Setup = {}) => {
  const database = createTestDatabase();
  const repositories = createRepositories(database, createLogger('silent'));
  repositories.destinations.sync(['/data/Movies', '/data/TvShows']);
  repositories.telegramUsers.save({ telegramId: USER_ID, name: 'Anton' });
  if (client) repositories.settings.set('torrentClient', client);

  const files = await startFileServer(fileBody);
  const calls: ApiCall[] = [];
  const added: Added[] = [];
  const moved: { hash: string; downloadDir: string }[] = [];

  const torrentClient = {
    checkDirectory: async (path: string) => {
      if (checkFails) throw new TorrentClientError('unreachable', 'down');
      return { exists: existing.includes(path), freeSpace: freeSpace[path] };
    },
    move: async (hash: string, downloadDir: string) => {
      moved.push({ hash, downloadDir });
    },
    getTorrents: async (hashes: string[]) =>
      (gone ? [] : hashes).map((hash) => ({
        hash,
        name: 'movie',
        state: 'downloading' as const,
        progress: 0,
        downloadSpeed: 0,
        eta: undefined,
        downloadDir: CLIENT_DEFAULT_DIR,
        errorMessage: undefined,
      })),
    add: async (source: TorrentSource, options: AddOptions) => {
      added.push({ source, options });
      return add ? add(source) : { hash: source.infoHash, name: 'movie', duplicate: false };
    },
  } as TorrentClient;

  const moveMenus = createMoveMenus();
  const bot = createBot(
    TOKEN,
    {
      ...repositories,
      createTorrentClient: () => torrentClient,
      moveMenus,
      logger: createLogger('silent'),
    },
    { apiRoot: files.apiRoot, botInfo: BOT_INFO },
  );
  bot.api.config.use(async (_previous, method, payload) => {
    const body = (payload ?? {}) as Record<string, unknown>;
    calls.push({ method, payload: body });
    return { ok: true, result: fakeResult(method, body) } as never;
  });

  const callsTo = (method: string) => calls.filter((call) => call.method === method);
  const history = () =>
    database
      .prepare('SELECT hash, name, download_dir, telegram_id, message_id FROM history')
      .all()
      .map((row) => ({ ...row }));
  return {
    bot,
    repositories,
    calls,
    callsTo,
    added,
    moved,
    history,
    moveMenus,
    close: files.close,
  };
};

let updateId = 0;
const userChat = (id: number) => ({ id, type: 'private' as const, first_name: 'Anton' });
const user = (id: number) => ({ id, is_bot: false, first_name: 'Anton' });

export const messageUpdate = (
  fields: Partial<Message>,
  { from = USER_ID, chat = userChat(from) as Message['chat'] } = {},
): Update => {
  updateId += 1;
  const message = { message_id: 10, date: 0, chat, from: user(from), ...fields } as NonNullable<
    Update['message']
  >;
  return { update_id: updateId, message };
};

export const commandUpdate = (command: string, options?: Parameters<typeof messageUpdate>[1]) =>
  messageUpdate(
    {
      text: command,
      entities: [{ type: 'bot_command', offset: 0, length: command.length }],
    },
    options,
  );

// /start from someone the bot doesn't know, with their name as Telegram shows it.
export const strangerStart = (sender: Partial<NonNullable<Message['from']>> = {}): Update => {
  const update = commandUpdate('/start', { from: STRANGER_ID });
  const message = update.message as NonNullable<Update['message']>;
  return { ...update, message: { ...message, from: { ...user(STRANGER_ID), ...sender } } };
};

export const documentUpdate = (document: Partial<NonNullable<Message['document']>> = {}) =>
  messageUpdate({
    document: {
      file_id: 'file-1',
      file_unique_id: 'unique-1',
      file_name: 'movie.torrent',
      mime_type: 'application/x-bittorrent',
      file_size: TORRENT_FILE.length,
      ...document,
    },
  });

// A press on a button under the bot's question, which replied to the user's original message.
export const pressUpdate = (data: string, original?: Partial<Message>): Update => {
  updateId += 1;
  const chat = userChat(USER_ID);
  const question = {
    message_id: 11,
    date: 0,
    chat,
    from: BOT_USER,
    text: 'Where should I download it?',
    ...(original && {
      reply_to_message: { message_id: 10, date: 0, chat, from: user(USER_ID), ...original },
    }),
  } as Message;
  return {
    update_id: updateId,
    callback_query: {
      id: `press-${updateId}`,
      from: user(USER_ID),
      chat_instance: 'chat',
      data,
      message: question,
    },
  };
};

export const ORIGINAL_DOCUMENT: Partial<Message> = {
  document: { file_id: 'file-1', file_unique_id: 'unique-1', file_name: 'movie.torrent' },
};

export const keyboardOf = (payload: Record<string, unknown>) =>
  (
    payload.reply_markup as {
      inline_keyboard: { text: string; callback_data: string }[][];
    }
  ).inline_keyboard;
