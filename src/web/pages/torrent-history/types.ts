import type { HistoryEntry } from '../../../database/index.ts';
import type { HistoryCleanupState } from '../../../history-cleanup/index.ts';
import type { HeaderOptions } from '../../layout/index.ts';

export type Notice = 'cleanup-saved' | 'cleaned';

export type TorrentHistoryPageState = {
  entries: HistoryEntry[];
  // Set when there are older entries: "Show more" loads the ones before it.
  moreBefore: number | undefined;
  cleanup: HistoryCleanupState;
  header: HeaderOptions;
  notice?: string;
  cleanupForm?: { enabled: boolean; interval: string; keep: string; error: string };
};
