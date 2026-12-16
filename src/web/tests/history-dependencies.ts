import type { Repositories } from '../../database/index.ts';
import { createHistoryCleanup } from '../../history-cleanup/index.ts';
import { createLogger } from '../../logger/index.ts';
import type { TorrentStatus } from '../../torrent-client/index.ts';

// What every test app needs for the History page; its own tests pass their own statuses.
export const historyDependencies = (
  repositories: Repositories,
  getTorrents: () => Promise<TorrentStatus[]> = async () => [],
) => ({
  history: repositories.history,
  historyCleanup: createHistoryCleanup({
    settings: repositories.settings,
    history: repositories.history,
    logger: createLogger('silent'),
  }),
  getTorrents,
});
