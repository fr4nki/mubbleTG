import { loadAsset } from './helpers.ts';
import type { Asset } from './types.ts';

// Explicit allowlist keyed by URL path: serving files by the requested name would open path traversal.
export const ASSETS: Record<string, Asset> = {
  '/static/htmx.min.js': loadAsset('htmx.org/dist/htmx.min.js', 'text/javascript; charset=utf-8'),
  '/static/global.css': loadAsset('./global.css', 'text/css; charset=utf-8'),
  '/static/theme.js': loadAsset('./theme.js', 'text/javascript; charset=utf-8'),
  '/static/connections.js': loadAsset('./connections.js', 'text/javascript; charset=utf-8'),
  '/static/local-time.js': loadAsset('./local-time.js', 'text/javascript; charset=utf-8'),
  '/static/app.css': loadAsset('./app.css', 'text/css; charset=utf-8'),
  // Browsers and the web manifest look for icons at the site root.
  '/favicon.ico': loadAsset('./favicon/favicon.ico', 'image/x-icon'),
  '/apple-touch-icon.png': loadAsset('./favicon/apple-touch-icon.png', 'image/png'),
  '/manifest.webmanifest': loadAsset('./favicon/manifest.webmanifest', 'application/manifest+json'),
  '/favicon-192.png': loadAsset('./favicon/favicon-192.png', 'image/png'),
  '/favicon-512.png': loadAsset('./favicon/favicon-512.png', 'image/png'),
};
