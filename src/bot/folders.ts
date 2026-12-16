import type { Destination } from '../database/index.ts';
import { formatBytes } from '../format/index.ts';
import type { Logger } from '../logger/index.ts';
import { BOT_TEXTS } from '../telegram/index.ts';
import type { TorrentClient } from '../torrent-client/index.ts';
import { describeClientError } from './helpers.ts';
import type { BotDependencies, FolderOption } from './types.ts';

// An empty list of folders means only the client's default folder is offered.
export type FolderChoice = { ok: true; folders: FolderOption[] } | { ok: false; text: string };

// Only folders the torrent client actually has are offered: downloading into a missing one fails.
export const existingFolders = async (
  client: TorrentClient,
  destinations: Destination[],
): Promise<FolderOption[]> => {
  const checks = await Promise.all(destinations.map(({ path }) => client.checkDirectory(path)));
  return destinations.flatMap((destination, index) => {
    const check = checks[index];
    return check?.exists ? [{ destination, freeSpace: check.freeSpace }] : [];
  });
};

export const loadFolderChoice = async ({
  settings,
  destinations,
  createTorrentClient,
  logger,
}: BotDependencies): Promise<FolderChoice> => {
  const clientSettings = settings.get().torrentClient;
  if (!clientSettings) return { ok: false, text: BOT_TEXTS.clientNotConfigured };
  try {
    const folders = await existingFolders(createTorrentClient(clientSettings), destinations.list());
    return { ok: true, folders };
  } catch (error) {
    logger.warn({ err: error }, 'Could not check the download folders');
    return { ok: false, text: BOT_TEXTS.foldersUnavailable(describeClientError(error)) };
  }
};

// The size is known only for a .torrent file, not for a magnet link.
export const choicePrompt = (folders: FolderOption[], size: number | undefined): string => {
  const prompt = folders.length > 0 ? BOT_TEXTS.chooseFolder : BOT_TEXTS.noFoldersUseDefault;
  return size === undefined ? prompt : `${prompt}\n${BOT_TEXTS.torrentSize(formatBytes(size))}`;
};

// The client picked the folder itself, so the history asks it where the torrent went.
export const actualDownloadDir = async (
  client: TorrentClient,
  hash: string,
  logger: Logger,
): Promise<string> => {
  try {
    const [torrent] = await client.getTorrents([hash]);
    return torrent?.downloadDir ?? '';
  } catch (error) {
    logger.warn({ err: error, hash }, 'Could not read where the torrent client put a torrent');
    return '';
  }
};
