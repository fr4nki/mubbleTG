import type { StartupCheckDependencies } from './types.ts';

// Problems are only logged: the web UI must stay up so they can be fixed from there.
// grammY keeps retrying an unreachable Telegram silently, so the reason is logged here.
const checkTelegram = async ({ settings, getBotInfo, logger }: StartupCheckDependencies) => {
  const token = settings.get().telegramBotToken;
  if (!token) return;
  const result = await getBotInfo(token);
  if (result.ok) return;
  logger.warn(
    result.reason === 'invalid'
      ? 'Telegram rejected the bot token: set a new one on the Connections page'
      : 'Telegram is unreachable: the bot will keep retrying',
  );
};

const checkTorrentClient = async ({
  settings,
  destinations,
  createTorrentClient,
  logger,
}: StartupCheckDependencies) => {
  const clientSettings = settings.get().torrentClient;
  if (!clientSettings) {
    logger.warn('Torrent client is not configured: set it up on the Connections page');
    return;
  }

  const client = createTorrentClient(clientSettings);
  try {
    const info = await client.getInfo();
    logger.info(info, 'Torrent client is reachable');
  } catch (error) {
    logger.warn({ err: error }, 'Torrent client is not available');
    return;
  }

  for (const { path } of destinations.list()) {
    try {
      if (!(await client.checkDirectory(path)).exists) {
        logger.warn({ path }, 'Destination folder does not exist in the torrent client');
      }
    } catch (error) {
      logger.warn({ err: error, path }, 'Could not check a destination folder');
    }
  }
};

export const runStartupChecks = async (deps: StartupCheckDependencies): Promise<void> => {
  await Promise.all([checkTelegram(deps), checkTorrentClient(deps)]);
};
