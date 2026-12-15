import { runCheck } from './check.ts';
import { CHECK_INTERVAL_MS } from './constants.ts';
import type { CheckResult, Notifier, NotifierDependencies } from './types.ts';

export const createNotifier = (deps: NotifierDependencies): Notifier => {
  const { logger } = deps;
  let timer: NodeJS.Timeout | undefined;
  let round: Promise<void> | undefined;
  let lastResult: CheckResult | undefined;

  // An unreachable client would otherwise log the same warning every minute.
  const logChange = (result: CheckResult) => {
    if (result === 'client-failed' && lastResult !== 'client-failed') {
      logger.warn('Torrent client is unreachable: notifications wait until it is back');
    }
    if (result === 'done' && lastResult === 'client-failed') {
      logger.info('Torrent client is reachable again: notifications resumed');
    }
    if (result !== 'skipped') lastResult = result;
  };

  const checkNow = () => {
    // A slow round (a hanging client) must not be joined by the next one.
    round ??= runCheck(deps)
      .then(logChange)
      .catch((error: unknown) => logger.error({ err: error }, 'Notification round failed'))
      .finally(() => {
        round = undefined;
      });
    return round;
  };

  return {
    start() {
      timer ??= setInterval(() => void checkNow(), CHECK_INTERVAL_MS);
    },
    async stop() {
      clearInterval(timer);
      timer = undefined;
      await round;
    },
    checkNow,
  };
};
