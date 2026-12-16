import type { HistoryCleanupInterval } from '../../../database/index.ts';

export const PAGE_SIZE = 100;

export const INTERVAL_LABELS: Record<HistoryCleanupInterval, string> = {
  day: 'Every day',
  week: 'Every week',
  month: 'Every month',
};
