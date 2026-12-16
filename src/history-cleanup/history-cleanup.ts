import { CHECK_INTERVAL_MS } from './constants.ts';
import { cleanupSettings, isDue } from './helpers.ts';
import type { HistoryCleanup, HistoryCleanupDependencies } from './types.ts';

export const createHistoryCleanup = ({
  settings,
  history,
  logger,
  now = () => new Date(),
}: HistoryCleanupDependencies): HistoryCleanup => {
  let timer: NodeJS.Timeout | undefined;

  const cleanNow = () => {
    const { keep } = cleanupSettings(settings.get());
    const removed = history.prune(keep);
    settings.set('historyCleanupLastRunAt', now().toISOString());
    logger.info({ removed, keep }, 'History cleaned up');
    return removed;
  };

  const checkNow = () => {
    const stored = settings.get();
    const { enabled, interval } = cleanupSettings(stored);
    if (!enabled || !isDue(interval, stored.historyCleanupLastRunAt, now())) return undefined;
    return cleanNow();
  };

  // A failed cleanup is tried again at the next check and must not stop the timer.
  const scheduledCheck = () => {
    try {
      checkNow();
    } catch (error) {
      logger.error({ err: error }, 'History cleanup failed');
    }
  };

  return {
    start() {
      if (timer) return;
      scheduledCheck();
      timer = setInterval(scheduledCheck, CHECK_INTERVAL_MS);
    },

    stop() {
      clearInterval(timer);
      timer = undefined;
    },

    checkNow,

    configure(next) {
      const wasEnabled = cleanupSettings(settings.get()).enabled;
      settings.set('historyCleanup', next);
      return next.enabled && !wasEnabled ? cleanNow() : checkNow();
    },

    cleanNow,

    state() {
      const stored = settings.get();
      const current = cleanupSettings(stored);
      return {
        settings: current,
        lastRunAt: stored.historyCleanupLastRunAt,
        total: history.count(),
        prunable: history.countPrunable(current.keep),
      };
    },
  };
};
