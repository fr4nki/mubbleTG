import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Asset } from './types.ts';

// Module specifier (a package path or a path relative to this file), not a cwd-relative path.
export const loadAsset = (specifier: string, type: string): Asset => ({
  body: readFileSync(fileURLToPath(import.meta.resolve(specifier))),
  type,
});
