import { serve } from '@hono/node-server';
import { loadConfigOrExit } from './config/index.ts';
import { createLogger } from './logger/index.ts';
import { createApp } from './web/index.ts';

const config = loadConfigOrExit();
const logger = createLogger(config.logLevel);
const app = createApp();

serve({ fetch: app.fetch, port: config.port }, (info) => {
  logger.info({ url: `http://localhost:${info.port}` }, 'Web server started');
});
