import { Hono } from 'hono';
import { etag } from 'hono/etag';
import { ASSETS } from './constants.ts';

export const staticRoutes = new Hono();

for (const [path, asset] of Object.entries(ASSETS)) {
  staticRoutes.get(path, etag(), (c) => {
    c.header('Content-Type', asset.type);
    // Stored but revalidated by ETag on every load: changes show up at once, unchanged files cost a 304.
    c.header('Cache-Control', 'no-cache');
    return c.body(asset.body);
  });
}
