import {
  DEFAULT_HISTORY_CLEANUP,
  type HistoryCleanupInterval,
  type HistoryCleanupSettings,
  type Settings,
} from '../database/index.ts';
import { CLEANUP_INTERVAL_MS, DUE_SLACK_MS } from './constants.ts';

export const cleanupSettings = (settings: Settings): HistoryCleanupSettings =>
  settings.historyCleanup ?? DEFAULT_HISTORY_CLEANUP;

export const isDue = (
  interval: HistoryCleanupInterval,
  lastRunAt: string | undefined,
  now: Date,
): boolean =>
  lastRunAt === undefined ||
  now.getTime() - Date.parse(lastRunAt) >= CLEANUP_INTERVAL_MS[interval] - DUE_SLACK_MS;
