import { Hono } from 'hono';
import { createCaptureLogger } from '../../../logger/tests/capture-logger.ts';
import type { AppEnv } from '../../types.ts';
import { createErrorHandler } from '../error-handler.ts';
import { createRequestLogger } from '../request-logger.ts';

export { LEVELS } from '../../../logger/tests/capture-logger.ts';

// A tiny app wired like the real one: request logger first, our error handler, a signed-in user.
export const setupLoggedApp = () => {
  const { logger, entries } = createCaptureLogger();

  const app = new Hono<AppEnv>()
    .onError(createErrorHandler(logger))
    .use(createRequestLogger(logger))
    .use(async (c, next) => {
      c.set('username', c.req.header('X-Test-User'));
      await next();
    })
    .get('/page', (c) => c.text('ok'))
    .post('/login', (c) => c.text('ok'))
    .get('/static/app.css', (c) => c.text('body {}'))
    .get('/destinations/7/status', (c) => c.text('found'))
    .get('/boom', () => {
      throw new Error('boom');
    });

  return { app, entries };
};
