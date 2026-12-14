import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Asset } from './types.ts';

// Module specifier, not a path: resolves from node_modules regardless of cwd.
export const loadAsset = (specifier: string, type: string): Asset => ({
  body: readFileSync(fileURLToPath(import.meta.resolve(specifier))),
  type,
});
