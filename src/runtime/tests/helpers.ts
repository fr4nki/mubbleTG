import type { BotFullInfo } from 'grammy/types';
import { createRepositories } from '../../database/index.ts';
import { createTestDatabase } from '../../database/tests/test-database.ts';
import { createLogger } from '../../logger/index.ts';
import { createCaptureLogger } from '../../logger/tests/capture-logger.ts';
import type { BotInfoResult } from '../../telegram/index.ts';
import type { TorrentClient } from '../../torrent-client/index.ts';
import { createRuntime } from '../runtime.ts';
import type { BotHandle } from '../types.ts';

// Polls until stopped like grammY does, rejecting start() with an abort, and remembers what happened.
export const createFakeBot = (token: string, stopFails = false) => {
  let running = false;
  let abort: (error: Error) => void = () => {};
  const bot = {
    token,
    started: 0,
    stopped: 0,
    start: (options?: { onStart?: (info: BotFullInfo) => void }) => {
      running = true;
      bot.started += 1;
      options?.onStart?.({ username: 'mubble_bot' } as BotFullInfo);
      return new Promise<void>((_resolve, reject) => {
        abort = reject;
      });
    },
    stop: async () => {
      running = false;
      bot.stopped += 1;
      abort(new Error('Aborted delay'));
      if (stopFails) throw new Error('Network request for getUpdates failed');
    },
    isRunning: () => running,
  };
  return bot;
};

type Stubs = {
  telegram?: BotInfoResult;
  stopFails?: boolean;
};

export const setupRuntime = (client: Partial<TorrentClient> = {}, stubs: Stubs = {}) => {
  const repositories = createRepositories(createTestDatabase(), createLogger('silent'));
  const { logger, entries } = createCaptureLogger();
  const bots: ReturnType<typeof createFakeBot>[] = [];
  const notifier = {
    running: false,
    start: () => {
      notifier.running = true;
    },
    stop: async () => {
      notifier.running = false;
    },
  };

  const runtime = createRuntime({
    settings: repositories.settings,
    destinations: repositories.destinations,
    createTorrentClient: () => client as TorrentClient,
    getBotInfo: async () => stubs.telegram ?? { ok: true, username: 'mubble_bot' },
    createBot: (token) => {
      const bot = createFakeBot(token, stubs.stopFails);
      bots.push(bot);
      return bot as unknown as BotHandle;
    },
    notifier,
    logger,
  });

  const messages = () => entries.map((entry) => entry.msg);
  return { runtime, repositories, bots, notifier, entries, messages };
};
