import { Hono } from 'hono';
import type { SettingsRepository } from '../../database/index.ts';

// For Docker's HEALTHCHECK: the web server answers and the database can be read. The bot and the
// torrent client are left out on purpose: they are fixed in the web UI, not by a restart.
export const createHealthRoutes = (settings: SettingsRepository) =>
  new Hono().get('/health', (c) => {
    settings.get();
    return c.text('ok');
  });
