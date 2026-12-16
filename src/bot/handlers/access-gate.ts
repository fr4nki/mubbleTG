import { Composer } from 'grammy';
import type { User } from 'grammy/types';
import { MAX_TELEGRAM_USER_NAME_LENGTH } from '../../database/index.ts';
import type { BotDependencies } from '../types.ts';

const displayName = ({ first_name, last_name }: User): string =>
  [first_name, last_name].filter(Boolean).join(' ').slice(0, MAX_TELEGRAM_USER_NAME_LENGTH);

// Only allowed users in private chats get past this. Everyone else gets no answer at all, so the
// bot doesn't reveal it exists; a stranger's /start is only recorded as a request for the web UI.
export const createAccessGate = ({ telegramUsers, logger }: BotDependencies) => {
  const composer = new Composer();
  composer.use(async (ctx, next) => {
    if (ctx.chat?.type !== 'private' || !ctx.from) return;
    if (telegramUsers.isAllowed(ctx.from.id)) return next();
    if (!ctx.hasCommand('start')) return;

    const telegramId = ctx.from.id;
    const result = telegramUsers.request({
      telegramId,
      name: displayName(ctx.from),
      username: ctx.from.username,
    });
    if (result === 'recorded') {
      logger.info({ telegramId, username: ctx.from.username }, 'Access requested');
    } else if (result === 'full') {
      logger.warn({ telegramId }, 'Access request not recorded: too many requests are waiting');
    }
  });
  return composer;
};
