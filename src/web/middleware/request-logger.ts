import type { MiddlewareHandler } from 'hono';
import type { Logger } from '../../logger/index.ts';
import type { AppEnv } from '../types.ts';
import { isQuietPath } from './helpers.ts';

// Logs after the response is ready, so the status and the signed-in admin are known.
// Only the path is logged: bodies and headers carry passwords and session cookies.
export const createRequestLogger =
  (logger: Logger): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const started = performance.now();
    await next();

    const { status } = c.res;
    const entry = {
      method: c.req.method,
      path: c.req.path,
      status,
      ms: Math.round(performance.now() - started),
      user: c.get('username'),
    };
    if (status >= 500) logger.error(entry, 'HTTP request');
    else if (isQuietPath(c.req.path)) logger.debug(entry, 'HTTP request');
    else logger.info(entry, 'HTTP request');
  };
