import { Bot } from 'grammy';
import { DEFAULT_API_ROOT } from './constants.ts';
import {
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

  // Strangers and group chats get no answer at all, so the bot doesn't reveal it exists.
  bot.use(async (ctx, next) => {
    if (ctx.chat?.type === 'private' && ctx.from && deps.telegramUsers.isAllowed(ctx.from.id)) {
      await next();
    }
  });

  bot.use(createStartHandler());
  bot.use(createTorrentHandler({ ...deps, apiRoot, token }));
  bot.use(createChooseFolderHandler({ ...deps, apiRoot, token }));
  bot.use(createMoveHandler(deps));

  bot.catch(({ error, ctx }) => {
    deps.logger.error({ err: error, updateId: ctx.update.update_id }, 'Bot update failed');
  });

  return bot;
};
