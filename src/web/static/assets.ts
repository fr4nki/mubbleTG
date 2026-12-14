import { loadAsset } from './load-asset.ts';
import type { Asset } from './types.ts';

// Explicit allowlist: mapping URL paths to files would open path traversal.
export const assets: Record<string, Asset> = {
  'htmx.min.js': loadAsset('htmx.org/dist/htmx.min.js', 'text/javascript; charset=utf-8'),
  'pico.min.css': loadAsset('@picocss/pico/css/pico.min.css', 'text/css; charset=utf-8'),
};
