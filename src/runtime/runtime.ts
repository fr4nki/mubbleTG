import { runStartupChecks } from './startup-checks.ts';
import type { BotHandle, Runtime, RuntimeDependencies } from './types.ts';

export const createRuntime = (deps: RuntimeDependencies): Runtime => {
  const { settings, logger } = deps;
  let bot: BotHandle | undefined;
  let queue = Promise.resolve();
  // Stopping a bot aborts its polling, which rejects start(); that is not an error worth logging.
  const stoppedOnPurpose = new WeakSet<BotHandle>();

  const stopBot = async () => {
    const current = bot;
    bot = undefined;
    if (!current?.isRunning()) return;
    stoppedOnPurpose.add(current);
    try {
      await current.stop();
    } catch (error) {
      logger.warn({ err: error }, 'Telegram bot did not stop cleanly');
    }
  };

  const startBot = () => {
    const token = settings.get().telegramBotToken;
    if (!token) {
      logger.warn('Telegram bot token is not set: the bot is off');
      return;
    }
    const current = deps.createBot(token);
    bot = current;
    // start() resolves only when polling stops, so it must not be awaited here.
    current
      .start({
        onStart: (info) => logger.info({ username: info.username }, 'Telegram bot started'),
      })
      .catch((error: unknown) => {
        if (!stoppedOnPurpose.has(current)) {
          logger.error({ err: error }, 'Telegram bot stopped with an error');
        }
      });
  };

  // Serialized, so two quick token changes can't leave two bots polling at once.
  const enqueue = (step: () => Promise<void> | void) => {
    queue = queue.then(step, step);
    return queue;
  };

  return {
    start: () => {
      void runStartupChecks(deps);
      deps.notifier.start();
      return enqueue(startBot);
    },
    restartBot: () =>
      enqueue(async () => {
        await stopBot();
        startBot();
      }),
    stop: () =>
      enqueue(async () => {
        await deps.notifier.stop();
        await stopBot();
      }),
  };
};
