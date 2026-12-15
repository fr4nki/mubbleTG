import type { OpenHistoryEntry } from '../database/index.ts';
import { BOT_TEXTS } from '../telegram/index.ts';
import type { TorrentStatus } from '../torrent-client/index.ts';
import { folderName } from './helpers.ts';
import type { CheckResult, NotifierDependencies } from './types.ts';

type Update = { text: string; close: boolean; error?: string };

// What, if anything, the user should hear about one watched torrent.
const decide = (
  entry: OpenHistoryEntry,
  status: TorrentStatus | undefined,
  deps: NotifierDependencies,
): Update | 'clear-error' | undefined => {
  if (!status) return { text: BOT_TEXTS.torrentRemoved(entry.name), close: true };
  if (status.progress >= 1) {
    return {
      text: BOT_TEXTS.downloaded(status.name, folderName(entry, deps.destinations)),
      close: true,
    };
  }
  if (status.state === 'error' && status.errorMessage) {
    // The same error is reported once; a different one is news again.
    if (status.errorMessage === entry.reportedError) return undefined;
    return {
      text: BOT_TEXTS.torrentFailed(status.name, status.errorMessage),
      close: false,
      error: status.errorMessage,
    };
  }
  // Once the error is gone, the same one coming back later deserves a new message.
  return entry.reportedError ? 'clear-error' : undefined;
};

export const runCheck = async (deps: NotifierDependencies): Promise<CheckResult> => {
  const { settings, history, telegramUsers, createTorrentClient, sendMessage, logger } = deps;
  const entries = history.open();
  if (entries.length === 0) return 'skipped';

  const { telegramBotToken: token, torrentClient } = settings.get();
  if (!token || !torrentClient) return 'skipped';

  let statuses: TorrentStatus[];
  try {
    const hashes = [...new Set(entries.map((entry) => entry.hash))];
    statuses = await createTorrentClient(torrentClient).getTorrents(hashes);
  } catch (error) {
    logger.debug({ err: error }, 'Could not read torrent statuses');
    return 'client-failed';
  }
  const byHash = new Map(statuses.map((status) => [status.hash, status]));

  for (const entry of entries) {
    const update = decide(entry, byHash.get(entry.hash), deps);
    if (update === undefined) continue;
    if (update === 'clear-error') {
      history.setReportedError(entry.hash, undefined);
      continue;
    }

    // A user who lost access is not told anything, but the torrent stops being watched.
    if (!telegramUsers.isAllowed(entry.telegramId)) {
      if (update.close) history.close(entry.hash);
      continue;
    }

    const sent = await sendMessage(token, entry.chatId, update.text, { replyTo: entry.messageId });
    // Only a user who blocked the bot can't be reached at all; anything else is retried next round.
    if (!sent.ok && sent.reason !== 'not-started') {
      logger.debug(
        { hash: entry.hash, reason: sent.reason },
        'Could not send a torrent notification',
      );
      continue;
    }
    if (update.close) history.close(entry.hash);
    else history.setReportedError(entry.hash, update.error);
    logger.info({ hash: entry.hash, closed: update.close }, 'Torrent notification sent');
  }
  return 'done';
};
