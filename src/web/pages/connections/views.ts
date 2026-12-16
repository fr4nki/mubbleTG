import { html } from 'hono/html';
import type { TorrentClientType } from '../../../torrent-client/index.ts';
import { type HeaderOptions, layout } from '../../layout/index.ts';
import {
  CLIENT_LABELS,
  CLIENT_TYPES,
  CLIENT_URL_EXAMPLES,
  KEEP_SECRET_PLACEHOLDER,
  LOGIN_FIELD_CLIENTS,
} from './constants.ts';
import { clientRequirement } from './helpers.ts';
import type { ConnectionStatus, ConnectionsPageState } from './types.ts';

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

const telegramForm = ({ tokenMask, error }: ConnectionsPageState['telegram']) => html`<form
    method="post" action="/connections/telegram">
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
      ? html`<form method="post" action="/connections/telegram/delete">
          <button type="submit" class="secondary outline">Delete token</button>
        </form>`
      : ''
  }`;

const telegramSection = (telegram: ConnectionsPageState['telegram']) => html`<article>
  <header><h2>Telegram bot</h2></header>
  ${statusPlaceholder('/connections/status/telegram')}
  ${telegram.tokenMask ? html`<p>Token: <code>${telegram.tokenMask}</code></p>` : ''}
  ${collapsible(Boolean(telegram.tokenMask), Boolean(telegram.error), 'Change token', telegramForm(telegram))}
</article>`;

// connections.js reads the data attributes to update the example, the note and the fields on change.
const clientOption = (type: TorrentClientType, selected: TorrentClientType) =>
  html`<option value="${type}" ${type === selected ? 'selected' : ''}
    data-placeholder="${CLIENT_URL_EXAMPLES[type]}" data-hint="${clientRequirement(type)}">
    ${CLIENT_LABELS[type]}
  </option>`;

const loginFieldAttributes = (field: keyof typeof LOGIN_FIELD_CLIENTS, type: TorrentClientType) => {
  const clients = LOGIN_FIELD_CLIENTS[field];
  return html`data-clients="${clients.join(' ')}" ${clients.includes(type) ? '' : 'hidden'}`;
};

const torrentClientForm = ({
  values,
  hasPassword,
  hasApiKey,
  error,
}: ConnectionsPageState['torrentClient']) => html`<form method="post" action="/connections/torrent-client">
    <label>
      Client
      <select name="type" data-client-select>
        ${CLIENT_TYPES.map((type) => clientOption(type, values.type))}
      </select>
    </label>
    <label>
      URL
      <input name="url" type="url" required value="${values.url}"
        placeholder="${CLIENT_URL_EXAMPLES[values.type]}" aria-describedby="client-hint">
      <small id="client-hint" data-client-hint>${clientRequirement(values.type)}</small>
    </label>
    <div class="grid">
      <label ${loginFieldAttributes('username', values.type)}>
        Username
        <input name="username" autocomplete="off" value="${values.username}">
      </label>
      <label>
        Password
        <input name="password" type="password" autocomplete="new-password"
          placeholder="${hasPassword ? KEEP_SECRET_PLACEHOLDER : ''}">
      </label>
    </div>
    <p class="or-divider" ${loginFieldAttributes('apiKey', values.type)}>or</p>
    <label ${loginFieldAttributes('apiKey', values.type)}>
      API key
      <input name="apiKey" type="password" autocomplete="off" aria-describedby="api-key-hint"
        placeholder="${hasApiKey ? KEEP_SECRET_PLACEHOLDER : ''}">
      <small id="api-key-hint">qBittorrent 5.2 or newer</small>
    </label>
    ${error ? html`<p role="alert"><mark>${error}</mark></p>` : ''}
    <button type="submit">Check and save</button>
  </form>
  <script src="/static/connections.js" defer></script>`;

const torrentClientSection = (client: ConnectionsPageState['torrentClient']) => html`<article>
  <header><h2>Torrent client</h2></header>
  ${statusPlaceholder('/connections/status/torrent-client')}
  ${client.savedUrl ? html`<p>Address: <code>${client.savedUrl}</code></p>` : ''}
  ${collapsible(Boolean(client.savedUrl), Boolean(client.error), 'Change connection', torrentClientForm(client))}
</article>`;

export const connectionsPage = (state: ConnectionsPageState, header: HeaderOptions) =>
  layout(
    'Connections',
    html`<h1>Connections</h1>
      <p>
        Connections to Telegram and the torrent client. Both are checked before saving, and the
        status shows whether they answer right now.
      </p>
      ${state.notice ? html`<p role="status"><ins>${state.notice}</ins></p>` : ''}
      ${telegramSection(state.telegram)}
      ${torrentClientSection(state.torrentClient)}`,
    { ...header, currentPath: '/connections' },
  );
