import { Hono } from 'hono';
import { assets } from './assets.ts';

export const staticRoutes = new Hono().get('/static/:name', (c) => {
  const asset = assets[c.req.param('name')];
  if (!asset) return c.notFound();
  c.header('Content-Type', asset.type);
  c.header('Cache-Control', 'public, max-age=86400');
  return c.body(asset.body);
});
