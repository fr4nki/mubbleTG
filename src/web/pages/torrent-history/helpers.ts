import type { HistoryEntry } from '../../../database/index.ts';
import type { TorrentStatus } from '../../../torrent-client/index.ts';
import type { TorrentHistoryPageDependencies } from '../../types.ts';
import type { Notice } from './types.ts';

export const entries = (count: number): string => `${count} ${count === 1 ? 'entry' : 'entries'}`;

export const noticeUrl = (notice: Notice, removed: number | undefined): string =>
  `/torrent-history?${new URLSearchParams({ notice, ...(removed !== undefined && { removed: String(removed) }) })}`;

const removedCount = (value: string | undefined): number | undefined =>
  value !== undefined && /^\d{1,9}$/.test(value) ? Number(value) : undefined;

export const noticeFromQuery = (query: Record<string, string | undefined>): string | undefined => {
  const removed = removedCount(query.removed);
  switch (query.notice) {
    case 'cleanup-saved':
      if (removed === undefined) return 'Auto cleanup saved';
      return removed === 0
        ? 'Auto cleanup saved: nothing old enough to remove yet'
        : `Auto cleanup saved and removed ${entries(removed)}`;
    case 'cleaned':
      return removed ? `Removed ${entries(removed)}` : 'Nothing to remove';
    default:
      return undefined;
  }
};

// One request for the whole page. Without a client, or when it fails, the rows keep what the
// database knows.
export const fetchLiveStatuses = async (
  {
    settings,
    getTorrents,
    logger,
  }: Pick<TorrentHistoryPageDependencies, 'settings' | 'getTorrents' | 'logger'>,
  open: HistoryEntry[],
): Promise<Map<string, TorrentStatus>> => {
  const client = settings.get().torrentClient;
  if (!client || open.length === 0) return new Map();
  try {
    const statuses = await getTorrents(client, [...new Set(open.map((entry) => entry.hash))]);
    return new Map(statuses.map((status) => [status.hash, status]));
  } catch (error) {
    logger.debug({ err: error }, 'Could not read torrent statuses for the History page');
    return new Map();
  }
};
