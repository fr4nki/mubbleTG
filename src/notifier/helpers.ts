import type { DestinationsRepository } from '../database/index.ts';
import { destinationTitle, type OpenHistoryEntry } from '../database/index.ts';
import { formatBytes, formatDuration } from '../format/index.ts';
import { BOT_TEXTS } from '../telegram/index.ts';
import type { TorrentStatus } from '../torrent-client/index.ts';

// Floored, so a torrent never shows 100% before it is actually done.
const percentOf = (progress: number): string => `${Math.floor(progress * 100)}%`;

export const progressLine = (status: TorrentStatus): string => {
  const percent = percentOf(status.progress);
  switch (status.state) {
    case 'queued':
      return BOT_TEXTS.progress.queued(percent);
    case 'stopped':
      return BOT_TEXTS.progress.stopped(percent);
    case 'checking':
      return BOT_TEXTS.progress.checking(percent);
    case 'error':
      return BOT_TEXTS.progress.error(percent);
    default:
      return BOT_TEXTS.progress.downloading(
        percent,
        status.downloadSpeed > 0 ? formatBytes(status.downloadSpeed) : undefined,
        status.eta === undefined ? undefined : formatDuration(status.eta),
      );
  }
};

// The text the bot put in its "added" message, so editing it changes nothing but the progress line.
export const addedText = (
  entry: OpenHistoryEntry,
  status: TorrentStatus | undefined,
  destinations: DestinationsRepository,
): string => {
  const destination =
    entry.destinationId === undefined ? undefined : destinations.get(entry.destinationId);
  const folder = destination ? destinationTitle(destination) : BOT_TEXTS.defaultFolderButton;
  // A magnet link's real name arrives with its metadata, after the message was sent.
  return BOT_TEXTS.added(status?.name ?? entry.name, folder);
};
