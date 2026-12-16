import { html } from 'hono/html';
import {
  destinationTitle,
  HISTORY_CLEANUP_INTERVALS,
  type HistoryEntry,
} from '../../../database/index.ts';
import { formatDuration } from '../../../format/index.ts';
import type { HistoryCleanupState } from '../../../history-cleanup/index.ts';
import { progressLine } from '../../../notifier/index.ts';
import type { TorrentStatus } from '../../../torrent-client/index.ts';
import { layout } from '../../layout/index.ts';
import { modal } from '../../modal/index.ts';
import { INTERVAL_LABELS } from './constants.ts';
import { entries } from './helpers.ts';
import type { TorrentHistoryPageState } from './types.ts';

const CLEAN_UP_DIALOG_ID = 'clean-up-dialog';

// UTC until local-time.js rewrites it in the browser's time zone.
const time = (iso: string) =>
  html`<time datetime="${iso}">${iso.slice(0, 16).replace('T', ' ')} UTC</time>`;

const statusId = (entry: HistoryEntry) => `history-status-${entry.id}`;

const closedStatus = (entry: HistoryEntry, closedAt: string): string => {
  if (entry.outcome === 'removed') return '🗑 Removed';
  if (entry.outcome !== 'downloaded') return 'Closed';
  const seconds = (Date.parse(closedAt) - Date.parse(entry.addedAt)) / 1000;
  return `🎉 Downloaded in ${formatDuration(seconds)}`;
};

const errorLine = (message: string | undefined) =>
  message ? html`<br><small>${message}</small>` : '';

const statusText = (entry: HistoryEntry, status: TorrentStatus | undefined) => {
  if (entry.closedAt !== undefined) return closedStatus(entry, entry.closedAt);
  if (status) return html`${progressLine(status)}${errorLine(status.errorMessage)}`;
  return entry.reportedError ? html`⚠️ Error${errorLine(entry.reportedError)}` : '⏳ Downloading';
};

// An open torrent's status is first what the database knows, then whatever the client says.
const statusCell = (entry: HistoryEntry) =>
  entry.closedAt === undefined
    ? html`<span id="${statusId(entry)}" aria-busy="true">${statusText(entry, undefined)}</span>`
    : html`<span>${statusText(entry, undefined)}</span>`;

// Swapped in place of the row's status by htmx (hx-swap-oob).
const liveStatus = (entry: HistoryEntry, status: TorrentStatus | undefined) =>
  html`<span id="${statusId(entry)}" hx-swap-oob="true">${statusText(entry, status)}</span>`;

export const liveStatusList = (entries: HistoryEntry[], statuses: Map<string, TorrentStatus>) =>
  html`${entries.map((entry) => liveStatus(entry, statuses.get(entry.hash)))}`;

const folderCell = (entry: HistoryEntry) =>
  entry.destination
    ? html`<span title="${entry.downloadDir}">${destinationTitle(entry.destination)}</span>`
    : html`<code>${entry.downloadDir}</code>`;

const entryRow = (entry: HistoryEntry) => html`<tr>
  <td class="nowrap">${time(entry.addedAt)}</td>
  <td class="history-name">${entry.name}</td>
  <td class="nowrap">${folderCell(entry)}</td>
  <td class="nowrap">${entry.userName ?? html`<code>${entry.telegramId}</code>`}</td>
  <td class="history-status">${statusCell(entry)}</td>
</tr>`;

const COLUMNS = 5;

// A hidden row that asks the client about this chunk's open torrents once it is on the page.
const progressLoader = (rows: HistoryEntry[]) => {
  const open = rows.filter((entry) => entry.closedAt === undefined);
  if (open.length === 0) return '';
  const ids = open.map((entry) => entry.id).join(',');
  return html`<tr hidden hx-get="/torrent-history/progress?ids=${ids}" hx-trigger="load" hx-swap="none"></tr>`;
};

const moreRow = (before: number | undefined) =>
  before === undefined
    ? ''
    : html`<tr id="history-more">
        <td colspan="${COLUMNS}">
          <button type="button" class="secondary outline small" hx-get="/torrent-history/more?before=${before}"
            hx-target="#history-more" hx-swap="outerHTML">Show more</button>
        </td>
      </tr>`;

// One page of rows; "Show more" replaces itself with the next one.
export const entryRows = (rows: HistoryEntry[], moreBefore: number | undefined) =>
  html`${rows.map(entryRow)}${progressLoader(rows)}${moreRow(moreBefore)}`;

const emptyRow = html`<tr>
  <td colspan="${COLUMNS}"><small>Nothing yet: torrents added through the bot show up here.</small></td>
</tr>`;

const cleanupSummary = ({ settings }: HistoryCleanupState): string =>
  settings.enabled
    ? `${INTERVAL_LABELS[settings.interval].toLowerCase()}, keeps the newest ${settings.keep}`
    : 'off';

const cleanUpDialog = ({ settings, prunable }: HistoryCleanupState) =>
  modal({
    id: CLEAN_UP_DIALOG_ID,
    title: `Remove ${entries(prunable)}?`,
    action: '/torrent-history/cleanup-now',
    open: false,
    body: html`<p>The newest ${settings.keep} stay, and so do torrents still downloading. This can't be undone.</p>`,
    submit: html`<button type="submit" form="${CLEAN_UP_DIALOG_ID}-form" class="danger">Clean up</button>`,
  });

const cleanupCard = (state: TorrentHistoryPageState) => {
  const { cleanup, cleanupForm: failed } = state;
  const enabled = failed?.enabled ?? cleanup.settings.enabled;
  const interval = failed?.interval ?? cleanup.settings.interval;
  const keep = failed?.keep ?? String(cleanup.settings.keep);
  return html`<article>
    <details class="add-form" ${failed ? 'open' : ''}>
      <summary><strong>Auto cleanup</strong>: ${cleanupSummary(cleanup)}</summary>
      <form method="post" action="/torrent-history/cleanup">
        <label>
          <input type="checkbox" role="switch" name="enabled" ${enabled ? 'checked' : ''}>
          Remove old entries automatically
        </label>
        <div class="grid">
          <label>
            How often
            <select name="interval">
              ${HISTORY_CLEANUP_INTERVALS.map(
                (value) =>
                  html`<option value="${value}" ${value === interval ? 'selected' : ''}>${INTERVAL_LABELS[value]}</option>`,
              )}
            </select>
          </label>
          <label>
            Keep the newest
            <input name="keep" type="number" inputmode="numeric" min="1" step="1" required value="${keep}">
            <small>Torrents still downloading always stay.</small>
          </label>
        </div>
        ${failed ? html`<p role="alert"><mark>${failed.error}</mark></p>` : ''}
        <button type="submit">Save</button>
      </form>
      <div class="actions cleanup-footer">
        <small>${entries(cleanup.total)} in total. Last cleanup:
          ${cleanup.lastRunAt ? time(cleanup.lastRunAt) : 'never'}.</small>
        <button type="button" class="danger small" commandfor="${CLEAN_UP_DIALOG_ID}" command="show-modal"
          ${cleanup.prunable === 0 ? 'disabled' : ''}>Clean up now</button>
      </div>
      ${cleanUpDialog(cleanup)}
    </details>
  </article>`;
};

export const torrentHistoryPage = (state: TorrentHistoryPageState) =>
  layout(
    'Torrent history',
    html`<h1>Torrent history</h1>
      <p>Every torrent added through the bot, newest first.</p>
      ${state.notice ? html`<p role="status"><ins>${state.notice}</ins></p>` : ''}
      ${cleanupCard(state)}
      <div class="overflow-auto">
        <table>
          <thead>
            <tr><th>Added</th><th>Name</th><th>Folder</th><th>User</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${state.entries.length > 0 ? entryRows(state.entries, state.moreBefore) : emptyRow}
          </tbody>
        </table>
      </div>
      <script src="/static/local-time.js" defer></script>`,
    { ...state.header, currentPath: '/torrent-history' },
  );
