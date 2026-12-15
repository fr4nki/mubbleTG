import type { Logger } from '../logger/index.ts';

// Docker sends SIGTERM and `node --watch` restarts the same way: stopping the bot first keeps
// Telegram from seeing two pollers when the next process starts.
export const registerShutdown = (logger: Logger, cleanup: () => Promise<void>): void => {
  const shutdown = async (signal: NodeJS.Signals) => {
    logger.info({ signal }, 'Shutting down');
    try {
      await cleanup();
    } catch (error) {
      logger.error({ err: error }, 'Shutdown failed');
    } finally {
      process.exit(0);
    }
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
};
