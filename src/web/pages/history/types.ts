import type { HistoryEntry } from '../../../database/index.ts';
import type { HistoryCleanupState } from '../../../history-cleanup/index.ts';

export type Notice = 'cleanup-saved' | 'cleaned';

export type HistoryPageState = {
  entries: HistoryEntry[];
  // Set when there are older entries: "Show more" loads the ones before it.
  moreBefore: number | undefined;
  cleanup: HistoryCleanupState;
  currentUsername: string | undefined;
  notice?: string;
  cleanupForm?: { enabled: boolean; interval: string; keep: string; error: string };
};
