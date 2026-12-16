import type { HistoryCleanupInterval } from '../database/index.ts';

const DAY_MS = 24 * 60 * 60_000;

// The shortest interval is a day, so checking once a day runs a cleanup at most a day late.
export const CHECK_INTERVAL_MS = DAY_MS;

export const CLEANUP_INTERVAL_MS: Record<HistoryCleanupInterval, number> = {
  day: DAY_MS,
  week: 7 * DAY_MS,
  month: 30 * DAY_MS,
};

// A daily check that fires a moment before the day is up must not push the cleanup a whole day.
export const DUE_SLACK_MS = 60 * 60_000;
