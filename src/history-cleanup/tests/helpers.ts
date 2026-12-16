import { createRepositories } from '../../database/index.ts';
import { createTestDatabase } from '../../database/tests/test-database.ts';
import { createLogger } from '../../logger/index.ts';
import { createCaptureLogger } from '../../logger/tests/capture-logger.ts';
import { createHistoryCleanup } from '../history-cleanup.ts';

export const START = new Date('2026-12-16T10:00:00.000Z');

export const hours = (count: number) => count * 60 * 60_000;

// `closed` finished torrents, then `open` ones still downloading, oldest first.
export const setupCleanup = ({ closed = 10, open = 0 } = {}) => {
  const repositories = createRepositories(createTestDatabase(), createLogger('silent'));
  for (let index = 0; index < closed + open; index += 1) {
    const hash = index.toString(16).padStart(40, '0');
    repositories.history.record({
      hash,
      name: `Torrent ${index}`,
      destinationId: undefined,
      downloadDir: '/data',
      telegramId: 42,
      chatId: 42,
      messageId: undefined,
    });
    if (index < closed) repositories.history.close(hash, 'downloaded');
  }

  const clock = { now: START };
  const { logger, entries } = createCaptureLogger();
  const cleanup = createHistoryCleanup({
    settings: repositories.settings,
    history: repositories.history,
    logger,
    now: () => clock.now,
  });
  const later = (ms: number) => {
    clock.now = new Date(clock.now.getTime() + ms);
  };
  return { cleanup, repositories, later, logs: entries };
};
