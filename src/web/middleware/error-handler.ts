import type { ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Logger } from '../../logger/index.ts';
import type { AppEnv } from '../types.ts';

// Replaces Hono's default handler, which writes to console.error past pino.
// The browser gets no details: the stack trace stays in the log.
export const createErrorHandler =
  (logger: Logger): ErrorHandler<AppEnv> =>
  (error, c) => {
    if (error instanceof HTTPException) return error.getResponse();
    logger.error({ err: error, method: c.req.method, path: c.req.path }, 'Unhandled error');
    return c.text('Internal Server Error', 500);
  };
