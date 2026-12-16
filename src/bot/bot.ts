import { Bot } from 'grammy';
import { DEFAULT_API_ROOT } from './constants.ts';
import {
  createAccessGate,
  createChooseFolderHandler,
  createMoveHandler,
  createStartHandler,
  createTorrentHandler,
} from './handlers/index.ts';
import type { BotDependencies, BotOptions } from './types.ts';

export const createBot = (token: string, deps: BotDependencies, options: BotOptions = {}): Bot => {
  const apiRoot = options.apiRoot ?? DEFAULT_API_ROOT;
  const bot = new Bot(token, {
    client: { apiRoot },
    ...(options.botInfo && { botInfo: options.botInfo }),
  });

  bot.use(createAccessGate(deps));

  bot.use(createStartHandler());
  bot.use(createTorrentHandler({ ...deps, apiRoot, token }));
  bot.use(createChooseFolderHandler({ ...deps, apiRoot, token }));
  bot.use(createMoveHandler(deps));

  bot.catch(({ error, ctx }) => {
    deps.logger.error({ err: error, updateId: ctx.update.update_id }, 'Bot update failed');
  });

  return bot;
};
