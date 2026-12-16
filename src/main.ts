import { serve } from '@hono/node-server';
import { createAdminsService, initAuth } from './auth/index.ts';
import { createBot, createMoveMenus } from './bot/index.ts';
import { loadConfigOrExit } from './config/index.ts';
import { createRepositories, initDatabaseOrExit } from './database/index.ts';
import { createHistoryCleanup } from './history-cleanup/index.ts';
import { createLogger } from './logger/index.ts';
import { createNotifier } from './notifier/index.ts';
import { createRuntime, registerShutdown } from './runtime/index.ts';
import { editMessageText, getBotInfo, sendMessage } from './telegram/index.ts';
import { createTorrentClient } from './torrent-client/index.ts';
import { createApp } from './web/index.ts';

const config = loadConfigOrExit();
const logger = createLogger(config.logLevel);
const database = initDatabaseOrExit(config.databasePath, logger.child({ module: 'database' }));
const repositories = createRepositories(database, logger.child({ module: 'repositories' }));
repositories.destinations.sync(config.destinations);

const authService = initAuth({
  config: config.auth,
  admins: repositories.admins,
  sessions: repositories.sessions,
  logger: logger.child({ module: 'auth' }),
});

const historyCleanup = createHistoryCleanup({
  settings: repositories.settings,
  history: repositories.history,
  logger: logger.child({ module: 'history-cleanup' }),
});
historyCleanup.start();

// Shared by the bot and the notifier, and kept across bot restarts.
const moveMenus = createMoveMenus();

const notifier = createNotifier({
  ...repositories,
  moveMenus,
  createTorrentClient,
  sendMessage,
  editMessage: editMessageText,
  logger: logger.child({ module: 'notifier' }),
});

const runtime = createRuntime({
  settings: repositories.settings,
  destinations: repositories.destinations,
  createTorrentClient,
  getBotInfo,
  notifier,
  createBot: (token) =>
    createBot(token, {
      ...repositories,
      createTorrentClient,
      moveMenus,
      logger: logger.child({ module: 'bot' }),
    }),
  logger: logger.child({ module: 'runtime' }),
});

const app = createApp({
  publicOrigin: config.publicOrigin,
  logger: logger.child({ module: 'web' }),
  authService,
  cookieSecure: config.cookieSecure,
  settings: repositories.settings,
  getBotInfo,
  checkTorrentClient: (settings) => createTorrentClient(settings).getInfo(),
  onBotTokenChanged: () => void runtime.restartBot(),
  history: repositories.history,
  historyCleanup,
  getTorrents: (client, hashes) => createTorrentClient(client).getTorrents(hashes),
  destinations: repositories.destinations,
  checkDirectory: (client, path) => createTorrentClient(client).checkDirectory(path),
  telegramUsers: repositories.telegramUsers,
  sendMessage,
  adminsService: createAdminsService({
    admins: repositories.admins,
    sessions: repositories.sessions,
  }),
});

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  logger.info({ url: `http://localhost:${info.port}` }, 'Web server started');
});
void runtime.start();

registerShutdown(logger, async () => {
  await runtime.stop();
  historyCleanup.stop();
  server.close();
  database.close();
});
