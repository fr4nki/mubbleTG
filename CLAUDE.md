# mubbleTG

Telegram bot that adds torrents to Transmission, qBittorrent or Deluge into a chosen folder, plus a minimal web UI for management.

## Code structure — mandatory rules

- **Every module is a directory with an `index.ts` barrel.** Outside the module, import it only through its `index.ts`; bypassing the barrel is not allowed. Inside a module, files import each other directly.
- **Always separate logic: one responsibility per file.** Schemas, loaders, types, helpers, routes — each in its own file. Never, under any circumstances, lump everything into one file.
- **The main file of a module is named after its directory** (`config/config.ts`, `logger/logger.ts`, `database/database.ts`) and is exported through the barrel.
- **Helpers live either in `helpers.ts`** (same idea as `types.ts`) **or in a `helpers/` directory**: one `helpers/{name}.ts` per helper plus a `helpers/index.ts` barrel; the rest of the module imports them only through that barrel. Never put helpers inside files with the main logic.
- **Types live in `types.ts`, constants in `constants.ts` — never next to logic.** The same placement rule applies to both. A type or constant used only inside its own file may stay there. As soon as another file in the same directory uses it, move it to that directory's `types.ts` / `constants.ts`. If it's used from a different directory, lift it one level up — to the nearest common parent of all its users. Zod schemas are not constants: they live in `schema.ts`.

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
// web/static/helpers.ts
import type { Asset } from './types.ts';
```

Examples:

```
src/config/
  config.ts     main file: loadConfigOrExit() validates env; on failure logs all errors and exits with code 1
  schema.ts     zod schema for environment variables
  types.ts      Env and Config types
  index.ts      barrel: the module's public API

src/database/
  database.ts   main file: initDatabaseOrExit()
  connection.ts openDatabase()
  migrate.ts    migrate()
  helpers/
    load-migrations.ts
    read-user-version.ts
    run-in-transaction.ts
    index.ts    barrel for helpers
  types.ts
  index.ts
```

## Language

Everything is in English: UI texts (web pages, bot messages), code comments, comments in config files (e.g. `.env.example`), everything printed to the console (logs, error messages), and this file. The only exception is test data that deliberately checks non-ASCII handling.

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
- After changes, run `npm run typecheck`, `npm run lint` (Biome: formatting, lint, import order; `npm run lint:fix` applies safe fixes) and `npm test`.
- Tests: built-in `node:test`. A test lives next to the code it tests, inside a `tests/` directory: `source/source.ts` → `source/tests/source.test.ts`. Test-only helpers (fakes, fixtures) go into the same `tests/` directory. `tests/` directories are not modules: no barrel, no main file.
- Torrent clients: the rest of the app talks only to the `TorrentClient` interface from `src/torrent-client`; each client is an adapter in `src/torrent-client/adapters/`. Adapters: Transmission (JSON-RPC 2.0, URL ends with `/transmission/rpc`), qBittorrent (Web API v2, URL ends with `/api/v2`, login cookie or a 5.2+ API key as Bearer) and Deluge (deluge-web JSON-RPC, URL ends with `/json`, password only; it connects the web UI to its first daemon if needed). Nothing outside an adapter may depend on client-specific behavior. Torrents are identified by info hash, never by a client's internal id.
  - Minimum versions live in `MIN_CLIENT_VERSIONS`; the adapters' "version too old" errors and the settings form both read it.
  - `TorrentClientError` messages are written for people (the web shows them as they are), except `rejected`, which carries the client's own message and gets a prefix. A wrong URL is `unreachable` with a hint about how the URL should end.
  - `createTorrentClient` returns the same client for the same settings, so qBittorrent and Deluge keep one login session instead of piling up a new one per call. Both log in again by themselves when the session expires or the client restarts.
  - qBittorrent and Deluge answer a duplicate with a bare failure, so their `add` looks the hash up first. qBittorrent gets `autoTMM=false` with a folder, or automatic management would ignore it. Deluge gets no label (it needs the Label plugin); qBittorrent's API has no error text, only the state.
- Formatting for people (sizes in binary units, rough durations) lives in `src/format`, shared by the bot, the notifier and the web.
- Logging: pino via `src/logger` only, never `console.*`. Exception: CLI scripts in `scripts/` print their result with `process.stdout.write`. Logs are JSON; `npm run dev` pipes them through pino-pretty.
- Dependencies: only popular, well-established packages; exact versions (`save-exact=true`).
- Auth: `src/auth` is the core (argon2id via built-in `node:crypto`, sessions, login throttling) and knows nothing about HTTP; `src/web/auth` is the HTTP layer (cookie, login/logout routes). Web admins (`admins` table) and Telegram users (`telegram_users`) are different entities. Every non-GET request must carry `Origin` equal to `PUBLIC_URL`.
- Web pages: one directory per page in `src/web/pages/<page>/` — routes in `<page>.ts`, templates in `views.ts`, form schemas in `schema.ts`. Calls to the outside world (Telegram, torrent client) are passed into `createApp` as dependencies, so web tests use stubs and need no network. Secrets (bot token, client password, API key) are never rendered into HTML. An empty secret field keeps the stored secret only where it can't leak: a password for the same client and login, an API key or Deluge's password for the same URL.
- Bot texts: every message the bot sends lives in `BOT_TEXTS` in `src/telegram/texts.ts`, never inline in the code, so the wording is edited in one place. This file is the one exception to the `constants.ts` rule.
- Bot (`src/bot`, grammY, long polling): answers only private chats of `allowed` users in `telegram_users`, everyone else gets silence. A stranger's `/start` is only recorded as a `waiting` entry (one per Telegram ID, at most `MAX_WAITING_REQUESTS` waiting); `blocked` entries are ignored completely. The Telegram users page decides: Allow sends `accessGranted`, Block tells them nothing, Delete lets a new `/start` ask again. The menu shows the number of waiting requests on every page: a middleware sets `waitingRequests`, and pages pass `headerOptions(c)` to the layout. Torrents are not stored anywhere: the bot's question with folder buttons replies to the user's message, and a button press reads that original message back (`reply_to_message`); a .torrent file is downloaded when the folders are offered (only to show its size) and again when one is chosen. Folder buttons show the free space the client reports (`checkDirectory`; not for qBittorrent, which can't tell per folder) and a ⚠️ where a .torrent won't fit, which can still be chosen. Button data is `folder:<destination id>`, `default` (the client's own folder, offered only when no destination exists) or `cancel`; moving an added torrent carries its info hash instead: `move:<hash>`, `moveto:<destination id>:<hash>`, `movecancel:<hash>`. Handlers are tested on fake updates with the grammY API replaced by a transformer, no network.
- Runtime (`src/runtime`): owns the bot's lifecycle. A token change on the Connections page restarts the bot in-process; startup checks (Telegram, torrent client, destination folders) only log warnings, so the web UI stays up to fix them; SIGTERM/SIGINT stop the bot, the history cleanup, the web server and the database in that order.
- Styles: `src/web/static/global.css` is pico-ant, an Ant Design flavoured copy of Pico CSS 2.1.1 (same selectors, classes and variables), kept in the repo so it can be customized here; it is excluded from Biome as third-party code. The app's own rules live in `app.css`, loaded after it.
- Docker: the `Dockerfile` runs the sources as they are (no build step, runtime dependencies only) on the exact Node from `.nvmrc` and `engines`, so a Node update changes all three. `docker-entrypoint.sh` starts as root, hands `/app/data` (the database folder) to `PUID:PGID` (default 1000) and drops to that user with su-exec; started as another user it just runs the command. `GET /health` (no login, logged only at debug) backs the `HEALTHCHECK` and covers the web server and the database only: a wrong bot token or client is fixed in the web UI, not by a restart. `.dockerignore` is an allowlist; `docker-compose.yml` is an example setup.
- Releases: `.github/workflows/ci.yml` runs Biome, tsc and the tests on every push to main and every pull request. `release.yml` runs on a `vX.Y.Z` tag: the same checks (it calls `ci.yml`), a check that the tag equals `version` in package.json, a `linux/amd64` + `linux/arm64` build pushed to `fr4nki/mubbletg` (Docker Hub) and `ghcr.io/fr4nki/mubbletg` as `X.Y.Z`, `X.Y`, `X` and `latest`, and the Docker Hub page from `DOCKERHUB.md`. To release: set the version in package.json and package-lock.json, commit, push a `vX.Y.Z` tag. Actions are pinned to exact versions, like npm dependencies. The variable `DOCKERHUB_USERNAME` and the secret `DOCKERHUB_TOKEN` (Read, Write, Delete: Docker Hub needs Delete to update the description); GHCR uses the workflow's `GITHUB_TOKEN`.
- Notifier (`src/notifier`): once a minute it asks the torrent client about the torrents in `history` that are still open (`closed_at IS NULL`) and replies to the bot's "✅ name → folder" message (`message_id`): finished → "Downloaded" and the row is closed with `outcome = 'downloaded'`; removed from the client → a message and the row is closed with `outcome = 'removed'`; an error → a message once per distinct error (`reported_error`). Rounds never overlap; a message Telegram didn't take is retried next round. While a torrent downloads it also edits that message, adding a progress line (percent, speed, time left) and passing the Move button again, since an edit without it would remove it; the line goes once the torrent is done or gone. It also stores the name the client reports, because a magnet link's real name arrives with its metadata. A message whose Move folder buttons are open is left alone (`moveMenus`, in memory, shared by the bot and the notifier), or the edit would replace the buttons mid-choice.
- History cleanup (`src/history-cleanup`): off by default; its settings (`historyCleanup`: on/off, every day/week/month, how many newest entries to keep) and the time of the last cleanup live in `settings`. It checks at start and then once a day (the shortest interval is a day; an hour of slack keeps a check that fires a moment early from skipping a day), and again when the settings are saved; turning it on cleans at once. A cleanup keeps the newest N entries and every open one, since the notifier still needs those. The web's "Clean up now" runs it by the saved number even while it is off.
- Torrent history page (`/torrent-history`, also where `/` and the login lead): `history` newest first, 100 rows at a time; "Show more" is a row that htmx replaces with the next rows and a new "Show more" (click-to-load). Each chunk with open torrents carries a hidden row that asks the client about them in one request (`/torrent-history/progress`), answered with out-of-band swaps of their status spans; without a client, or when it fails, a row keeps what the database knows. The server writes times in UTC; `local-time.js` rewrites every `<time datetime>` in the browser's time zone, including rows from "Show more".
- Logs never contain secrets: pino redacts secret fields, and the error serializer strips bot tokens that grammY puts into request URLs.
- Database access: SQL lives only in `src/database/repositories/`; the rest of the app works with the objects from `createRepositories()` and never touches SQL or row types. Destination order is the `position` column, changed only through `reorder(ids)`. Destination paths come only from the `DESTINATIONS` env variable: `sync(paths)` applies it on start, and the web UI changes only how folders look on their buttons (label, optional emoji icon) and their order. Whether a folder exists and how much space is free there is asked of the torrent client (`checkDirectory`), because the client writes there from its own filesystem; this service mounts no media folders.
- Database: built-in `node:sqlite`. Schema changes only via a new numbered file in `src/database/migrations/` (`NNN-name.sql`, no gaps); never edit a migration that has already been applied. `001-init.sql` is the schema of the first public version (the development history was squashed into it); everything after it is a new file, so existing databases upgrade with a new image.
- Environment variables are defined in `src/config/schema.ts`. A variable without `.default()` is required: the service won't start without it. Add new variables to `.env.example`.
