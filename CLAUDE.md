# mubbleTG

Telegram bot that adds torrents to Transmission into a chosen folder, plus a minimal web UI for management.

## Code structure — mandatory rules

- **Every module is a directory with an `index.ts` barrel.** Outside the module, import it only through its `index.ts`; bypassing the barrel is not allowed. Inside a module, files import each other directly.
- **Always separate logic: one responsibility per file.** Schemas, loaders, types, helpers, routes — each in its own file. Never, under any circumstances, lump everything into one file.
- **Helpers go in separate files too**, never inside files with the main logic.
- **Types live in `types.ts`, never next to logic.** A type used only inside its own file may stay there. As soon as another file in the same directory uses it, move it to that directory's `types.ts`. If it's used from a different directory, lift it to the `types.ts` one level up — the nearest common parent of all its users.

```ts
// Bad — the type sits next to logic and other files import it from there:
// web/static/load-asset.ts
export type Asset = { body: Uint8Array<ArrayBuffer>; type: string };
export const loadAsset = (specifier: string, type: string): Asset => ({
  /* ... */
});

// Good:
// web/static/types.ts
export type Asset = { body: Uint8Array<ArrayBuffer>; type: string };
// web/static/load-asset.ts
import type { Asset } from './types.ts';
```

Example — the config module:

```
src/config/
  schema.ts   zod schema for environment variables
  types.ts    Env and Config types
  config.ts   loadConfigOrExit(): validates env; on failure logs all errors and exits with code 1
  index.ts    barrel: the module's public API
```

## Language

English only for: code comments, comments in config files (e.g. `.env.example`), everything printed to the console (logs, error messages), and this file.

## Code comments

- Only where a function or constant can be misread, or where the code could lead to bugs. Otherwise, no comment.
- 1–3 lines max.
- Don't restate what the code does. A comment explains what problem the code solves and why it is written this way.
- If behavior is non-obvious, first try to make it obvious from the code itself (function name, types); comment only if that isn't possible.

```ts
// Bad — restates the code:
// Reads a file from an npm package.

// Good — why, and what it guards against:
// Module specifier, not a path: resolves from node_modules regardless of cwd.
```

## Technical notes

- Node.js 26.15.0 via nvm (`.nvmrc`); the version is pinned in `engines` with `engine-strict=true`.
- TypeScript runs without a build step (Node strips types), so:
  - imports always include the `.ts` extension; a barrel is imported as `./dir/index.ts`;
  - no `enum`, no constructor parameter properties, no JSX (`erasableSyntaxOnly` in tsconfig).
- After changes, run `npm run typecheck` and `npm run lint` (Biome: formatting, lint, import order; `npm run lint:fix` applies safe fixes).
- Logging: pino via `src/logger` only, never `console.*`. Logs are JSON; `npm run dev` pipes them through pino-pretty.
- Dependencies: only popular, well-established packages; exact versions (`save-exact=true`).
- Environment variables are defined in `src/config/schema.ts`. A variable without `.default()` is required: the service won't start without it. Add new variables to `.env.example`.
