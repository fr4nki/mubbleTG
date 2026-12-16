import type { MiddlewareHandler } from 'hono';
import type { TelegramUsersRepository } from '../../database/index.ts';
import type { AppEnv } from '../types.ts';

// Every page's menu shows how many access requests wait for a decision.
export const createWaitingRequestsCounter =
  (telegramUsers: Pick<TelegramUsersRepository, 'countWaiting'>): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    c.set('waitingRequests', telegramUsers.countWaiting());
    await next();
  };
