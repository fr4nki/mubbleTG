import { html } from 'hono/html';
import { logOutIcon } from '../icons/index.ts';
import { footer } from './footer.ts';

const NAV_ITEMS = [
  { href: '/history', label: 'History' },
  { href: '/connections', label: 'Connections' },
  { href: '/destinations', label: 'Destinations' },
  { href: '/telegram-users', label: 'Telegram users' },
  { href: '/web-admins', label: 'Web admins' },
];

type LayoutOptions = {
  username?: string;
  currentPath?: string;
  header?: boolean;
};

export const layout = (
  title: string,
  content: unknown,
  { username, currentPath, header = true }: LayoutOptions = {},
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
                  <strong class="brand"><img src="/favicon-192.png" alt="" width="64" height="64">mubbleTG</strong>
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
                  ({ href, label }) =>
                    html`<li><a href="${href}" ${href === currentPath ? html`aria-current="page"` : ''}>${label}</a></li>`,
                )}
              </ul>
            </nav>
          </header>`
        : ''
    }
    <main class="container">${content}</main>
    ${footer}
  </body>
</html>`;
