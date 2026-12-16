import { moveKeyboard } from '../bot/index.ts';
import type { HistoryOutcome, OpenHistoryEntry } from '../database/index.ts';
import { BOT_TEXTS } from '../telegram/index.ts';
import type { TorrentStatus } from '../torrent-client/index.ts';
import { addedText, progressLine } from './helpers.ts';
import type { CheckResult, NotifierDependencies } from './types.ts';

// An outcome closes the entry: the torrent is no longer watched.
type Update = { text: string; outcome?: HistoryOutcome; error?: string };

// What, if anything, the user should hear about one watched torrent.
const decide = (
  entry: OpenHistoryEntry,
  status: TorrentStatus | undefined,
): Update | 'clear-error' | undefined => {
  if (!status) return { text: BOT_TEXTS.torrentRemoved, outcome: 'removed' };
  if (status.progress >= 1) {
    return { text: BOT_TEXTS.downloaded, outcome: 'downloaded' };
  }
  if (status.state === 'error' && status.errorMessage) {
    // The same error is reported once; a different one is news again.
    if (status.errorMessage === entry.reportedError) return undefined;
    return { text: BOT_TEXTS.torrentFailed(status.errorMessage), error: status.errorMessage };
  }
  // Once the error is gone, the same one coming back later deserves a new message.
  return entry.reportedError ? 'clear-error' : undefined;
};

// The bot's "added" message shows the progress while the torrent downloads and loses that line once
// it is done or gone. A failed edit changes nothing else: the next round simply tries again.
const updateMessage = async (
  deps: NotifierDependencies,
  token: string,
  entry: OpenHistoryEntry,
  status: TorrentStatus | undefined,
) => {
  // Editing would also replace the folder buttons someone is choosing from.
  if (entry.messageId === undefined || deps.moveMenus.isOpen(entry.hash)) return;
  const text = addedText(entry, status, deps.destinations);
  const downloading = status !== undefined && status.progress < 1;
  const result = await deps.editMessage(
    token,
    entry.chatId,
    entry.messageId,
    downloading ? `${text}\n${progressLine(status)}` : text,
    { replyMarkup: moveKeyboard(entry.hash) },
  );
  if (!result.ok && result.reason !== 'unchanged') {
    deps.logger.debug(
      { hash: entry.hash, reason: result.reason },
      'Could not update the torrent message',
    );
  }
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
    const status = byHash.get(entry.hash);
    if (status && status.name !== entry.name) history.rename(entry.hash, status.name);
    const decision = decide(entry, status);
    if (decision === 'clear-error') history.setReportedError(entry.hash, undefined);
    const update = decision === 'clear-error' ? undefined : decision;

    // A user who lost access is not told anything, but the torrent stops being watched.
    if (!telegramUsers.isAllowed(entry.telegramId)) {
      if (update?.outcome) history.close(entry.hash, update.outcome);
      continue;
    }

    await updateMessage(deps, token, entry, status);
    if (update === undefined) continue;

    const sent = await sendMessage(token, entry.chatId, update.text, { replyTo: entry.messageId });
    // Only a user who blocked the bot can't be reached at all; anything else is retried next round.
    if (!sent.ok && sent.reason !== 'not-started') {
      logger.debug(
        { hash: entry.hash, reason: sent.reason },
        'Could not send a torrent notification',
      );
      continue;
    }
    if (update.outcome) history.close(entry.hash, update.outcome);
    else history.setReportedError(entry.hash, update.error);
    logger.info({ hash: entry.hash, outcome: update.outcome }, 'Torrent notification sent');
  }
  return 'done';
};
