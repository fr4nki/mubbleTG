import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { createWebAuth } from './auth/index.ts';
import { createHealthRoutes } from './health/index.ts';
import { createErrorHandler, createOriginGuard, createRequestLogger } from './middleware/index.ts';
import {
  createDestinationsRoutes,
  createSettingsRoutes,
  createTelegramUsersRoutes,
  createWebAdminsRoutes,
} from './pages/index.ts';
import { staticRoutes } from './static/index.ts';
import type { AppEnv, WebDependencies } from './types.ts';

export const createApp = ({
  publicOrigin,
  logger,
  authService,
  cookieSecure,
  settings,
  getBotInfo,
  checkTorrentClient,
  onBotTokenChanged,
  destinations,
  directoryExists,
  telegramUsers,
  sendMessage,
  adminsService,
}: WebDependencies) => {
  const webAuth = createWebAuth({ authService, cookieSecure });

  return (
    new Hono<AppEnv>()
      .onError(createErrorHandler(logger))
      // Pages, CSS and JS go out gzipped, so the stylesheet needs no minifier or build step.
      .use(compress())
      .use(createRequestLogger(logger))
      .use(createOriginGuard(publicOrigin))
      .route('/', staticRoutes)
      .route('/', createHealthRoutes(settings))
      .use(webAuth.middleware)
      .route('/', webAuth.routes)
      .route(
        '/',
        createSettingsRoutes({ settings, getBotInfo, checkTorrentClient, onBotTokenChanged }),
      )
      .route('/', createDestinationsRoutes({ destinations, settings, directoryExists }))
      .route('/', createTelegramUsersRoutes({ telegramUsers, settings, sendMessage }))
      .route(
        '/',
        createWebAdminsRoutes({
          adminsService,
          authEnabled: authService !== undefined,
          cookieSecure,
        }),
      )
      .get('/', (c) => c.redirect('/settings', 303))
  );
};
