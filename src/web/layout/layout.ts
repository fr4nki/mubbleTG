import { html } from 'hono/html';
import { logOutIcon } from '../icons/index.ts';
import { TAGLINE } from './constants.ts';
import { footer } from './footer.ts';
import type { LayoutOptions } from './types.ts';

const NAV_ITEMS = [
  { href: '/torrent-history', label: 'Torrent history' },
  { href: '/connections', label: 'Connections' },
  { href: '/destinations', label: 'Destinations' },
  { href: '/telegram-users', label: 'Telegram users', countsWaitingRequests: true },
  { href: '/web-admins', label: 'Web admins' },
];

export const layout = (
  title: string,
  content: unknown,
  { username, waitingRequests, currentPath, header = true }: LayoutOptions = {},
) =>
  html`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · mubbleTG</title>
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="stylesheet" href="/static/global.css">
    <link rel="stylesheet" href="/static/app.css">
    <script src="/static/theme.js"></script>
    <script src="/static/htmx.min.js" defer></script>
  </head>
  <body>
    ${
      header
        ? html`<header class="container">
            <nav>
              <ul>
                <li>
                  <span class="brand">
                    <img src="/favicon-192.png" alt="" width="64" height="64">
                    <span class="brand-text"><strong>mubbleTG</strong><small>${TAGLINE}</small></span>
                  </span>
                </li>
              </ul>
              ${
                username
                  ? html`<ul>
                      <li>${username}</li>
                      <li>
                        <form method="post" action="/logout">
                          <button type="submit" class="secondary outline small icon" style="margin-bottom: 0"
                            aria-label="Log out" data-tooltip="Log out" data-placement="bottom">${logOutIcon}</button>
                        </form>
                      </li>
                    </ul>`
                  : ''
              }
            </nav>
            <hr>
            <nav class="main-nav">
              <ul>
                ${NAV_ITEMS.map(
                  ({ href, label, countsWaitingRequests }) =>
                    html`<li><a href="${href}" ${href === currentPath ? html`aria-current="page"` : ''}>${label}${countsWaitingRequests && waitingRequests ? ` (${waitingRequests})` : ''}</a></li>`,
                )}
              </ul>
            </nav>
            <hr>
          </header>`
        : ''
    }
    <main class="container">${content}</main>
    ${footer}
  </body>
</html>`;
