import type { HistoryCleanupSettings } from './types.ts';

export const HISTORY_CLEANUP_INTERVALS = ['day', 'week', 'month'] as const;

// Off until someone turns it on: history is never removed without being asked.
export const DEFAULT_HISTORY_CLEANUP: HistoryCleanupSettings = {
  enabled: false,
  interval: 'week',
  keep: 1000,
};
