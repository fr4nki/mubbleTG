import { createAdminsService } from '../../../../auth/index.ts';
import { createRepositories } from '../../../../database/index.ts';
import { createTestDatabase } from '../../../../database/tests/test-database.ts';
import { createLogger } from '../../../../logger/index.ts';
import type { SendMessageResult } from '../../../../telegram/index.ts';
import { historyDependencies } from '../../../tests/history-dependencies.ts';
import { createApp } from '../../../web.ts';

export const ORIGIN = 'http://mubble.test';

export const BOT_TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwxyz';

type Setup = {
  botToken?: string;
  sendResult?: SendMessageResult;
};

export const setupTelegramUsersApp = ({ botToken, sendResult = { ok: true } }: Setup = {}) => {
  const repositories = createRepositories(createTestDatabase(), createLogger('silent'));
  if (botToken) repositories.settings.set('telegramBotToken', botToken);
  const sentMessages: { token: string; chatId: number; text: string }[] = [];

  const app = createApp({
    publicOrigin: ORIGIN,
    logger: createLogger('silent'),
    authService: undefined,
    cookieSecure: false,
    settings: repositories.settings,
    onBotTokenChanged: () => {},
    telegramUsers: repositories.telegramUsers,
    ...historyDependencies(repositories),
    destinations: repositories.destinations,
    checkDirectory: async () => ({ exists: true, freeSpace: undefined }),
    sendMessage: async (token, chatId, text) => {
      sentMessages.push({ token, chatId, text });
      return sendResult;
    },
    adminsService: createAdminsService({
      admins: repositories.admins,
      sessions: repositories.sessions,
    }),
    getBotInfo: async () => ({ ok: false, reason: 'unreachable' }),
    checkTorrentClient: async () => {
      throw new Error('not used in Telegram users tests');
    },
  });
  return { app, telegramUsers: repositories.telegramUsers, sentMessages };
};

type App = ReturnType<typeof setupTelegramUsersApp>['app'];

export const post = (app: App, path: string, fields: Record<string, string> = {}) =>
  app.request(path, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: { Origin: ORIGIN },
  });

export const page = async (app: App, path = '/telegram-users') => (await app.request(path)).text();
