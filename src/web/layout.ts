import { html } from 'hono/html';

export const layout = (title: string, content: unknown) => html`<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · mubbleTG</title>
    <link rel="stylesheet" href="/static/pico.min.css">
    <script src="/static/htmx.min.js" defer></script>
  </head>
  <body>
    <main class="container">${content}</main>
  </body>
</html>`;
