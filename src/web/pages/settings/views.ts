import { html } from 'hono/html';
import { layout } from '../../layout/index.ts';
import { CLIENT_LABELS } from './constants.ts';
import type { ConnectionStatus, SettingsPageState } from './types.ts';

// Rendered immediately; htmx replaces it with the live status once the page has loaded.
const statusPlaceholder = (url: string) =>
  html`<p hx-get="${url}" hx-trigger="load" hx-swap="outerHTML">
    Status: <span aria-busy="true">checking…</span>
  </p>`;

const statusValue = (status: ConnectionStatus) => {
  switch (status.state) {
    case 'not-configured':
      return html`<mark>not configured</mark>`;
    case 'connected':
      return html`<ins>connected</ins> · ${status.details}`;
    case 'error':
      return html`<strong style="color: var(--pico-del-color)">error</strong> · ${status.message}`;
  }
};

export const statusLine = (status: ConnectionStatus) => html`<p>Status: ${statusValue(status)}</p>`;

// Once a connection works its form is tucked away; an error keeps it open to show what went wrong.
const collapsible = (collapse: boolean, open: boolean, summary: string, content: unknown) =>
  collapse
    ? html`<details ${open ? 'open' : ''}><summary>${summary}</summary>${content}</details>`
    : content;

const telegramForm = ({ tokenMask, error }: SettingsPageState['telegram']) => html`<form
    method="post" action="/settings/telegram">
    <label>
      ${tokenMask ? 'New token' : 'Token'}
      <input name="token" autocomplete="off" required placeholder="123456789:AA…"
        ${error ? html`aria-invalid="true"` : ''}>
      ${error ? html`<small>${error}</small>` : ''}
    </label>
    <button type="submit">Check and save</button>
  </form>
  ${
    tokenMask
      ? html`<form method="post" action="/settings/telegram/delete">
          <button type="submit" class="secondary outline">Delete token</button>
        </form>`
      : ''
  }`;

const telegramSection = (telegram: SettingsPageState['telegram']) => html`<article>
  <header><h2>Telegram bot</h2></header>
  ${statusPlaceholder('/settings/status/telegram')}
  ${telegram.tokenMask ? html`<p>Token: <code>${telegram.tokenMask}</code></p>` : ''}
  ${collapsible(Boolean(telegram.tokenMask), Boolean(telegram.error), 'Change token', telegramForm(telegram))}
</article>`;

const torrentClientForm = ({
  values,
  hasPassword,
  error,
}: SettingsPageState['torrentClient']) => html`<form method="post" action="/settings/torrent-client">
    <label>
      Client
      <select name="type">
        ${Object.entries(CLIENT_LABELS).map(
          ([value, label]) =>
            html`<option value="${value}" ${value === values.type ? 'selected' : ''}>${label}</option>`,
        )}
      </select>
    </label>
    <label>
      RPC URL
      <input name="url" type="url" required value="${values.url}"
        placeholder="http://transmission:9091/transmission/rpc">
    </label>
    <div class="grid">
      <label>
        Username
        <input name="username" autocomplete="off" value="${values.username}">
      </label>
      <label>
        Password
        <input name="password" type="password" autocomplete="new-password"
          placeholder="${hasPassword ? 'leave empty to keep the current one' : ''}">
      </label>
    </div>
    ${error ? html`<p role="alert"><mark>${error}</mark></p>` : ''}
    <button type="submit">Check and save</button>
  </form>`;

const torrentClientSection = (client: SettingsPageState['torrentClient']) => html`<article>
  <header><h2>Torrent client</h2></header>
  ${statusPlaceholder('/settings/status/torrent-client')}
  ${client.savedUrl ? html`<p>Address: <code>${client.savedUrl}</code></p>` : ''}
  ${collapsible(Boolean(client.savedUrl), Boolean(client.error), 'Change connection', torrentClientForm(client))}
</article>`;

export const settingsPage = (state: SettingsPageState, username: string | undefined) =>
  layout(
    'Settings',
    html`<h1>Settings</h1>
      <p>
        Connections to Telegram and the torrent client. Both are checked before saving, and the
        status shows whether they answer right now.
      </p>
      ${state.notice ? html`<p role="status"><ins>${state.notice}</ins></p>` : ''}
      ${telegramSection(state.telegram)}
      ${torrentClientSection(state.torrentClient)}`,
    { username, currentPath: '/settings' },
  );
