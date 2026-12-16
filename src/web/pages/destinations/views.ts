import { html } from 'hono/html';
import { type Destination, destinationTitle } from '../../../database/index.ts';
import { formatBytes } from '../../../format/index.ts';
import { arrowDownIcon, arrowUpIcon, penLineIcon } from '../../icons/index.ts';
import { layout } from '../../layout/index.ts';
import { modal } from '../../modal/index.ts';
import { DESTINATION_ICONS } from './constants.ts';
import type { DestinationsPageState, DirectoryStatus } from './types.ts';

const DANGER = 'color: var(--pico-del-color)';

// Rendered immediately; htmx replaces it with the live status once the page has loaded.
const statusPlaceholder = (id: number) =>
  html`<span hx-get="/destinations/${id}/status" hx-trigger="load" hx-swap="outerHTML" aria-busy="true">checking…</span>`;

export const statusValue = (status: DirectoryStatus) => {
  switch (status.state) {
    case 'found':
      return status.freeSpace === undefined
        ? html`<span><ins>found</ins></span>`
        : html`<span><ins>found</ins> · ${formatBytes(status.freeSpace)} free</span>`;
    case 'not-found':
      return html`<span><strong style="${DANGER}">not found</strong></span>`;
    case 'no-client':
      return html`<span><mark>torrent client not configured</mark></span>`;
    case 'error':
      // The reason goes into a tooltip: a long message would make this row taller than the rest.
      return html`<span><strong style="${DANGER}" data-tooltip="${status.message}">error</strong></span>`;
  }
};

const moveButtons = (destination: Destination, index: number, count: number) => html`<form
  method="post" action="/destinations/${destination.id}/move" class="actions">
  <button type="submit" name="direction" value="up" class="secondary outline small icon"
    aria-label="Move up" ${index === 0 ? 'disabled' : ''}>${arrowUpIcon}</button>
  <button type="submit" name="direction" value="down" class="secondary outline small icon"
    aria-label="Move down" ${index === count - 1 ? 'disabled' : ''}>${arrowDownIcon}</button>
</form>`;

// Plain radio buttons styled as tiles, so picking an icon needs no JavaScript.
const iconPicker = (dialogId: string, selected: string) => html`<fieldset>
  <legend>Icon</legend>
  <div class="icon-picker">
    ${['', ...DESTINATION_ICONS].map((icon, index) => {
      const inputId = `${dialogId}-icon-${index}`;
      return html`<input type="radio" name="icon" id="${inputId}" value="${icon}" ${icon === selected ? 'checked' : ''}>
        <label for="${inputId}" ${icon ? '' : html`aria-label="No icon"`}>${icon || '—'}</label>`;
    })}
  </div>
</fieldset>`;

const editDialog = (
  destination: Destination,
  id: string,
  form: DestinationsPageState['editForm'],
) => {
  const failed = form?.id === destination.id ? form : undefined;
  return modal({
    id,
    title: `Edit ${destinationTitle(destination)}`,
    action: `/destinations/${destination.id}/edit`,
    open: failed !== undefined,
    body: html`${iconPicker(id, failed?.icon ?? destination.icon ?? '')}
      <label>
        Label
        <input name="label" autocomplete="off" required maxlength="32" value="${failed?.label ?? destination.label}">
        <small>Shown on the Telegram button for <code>${destination.path}</code>.</small>
      </label>
      ${failed ? html`<p role="alert"><mark>${failed.error}</mark></p>` : ''}`,
    submit: html`<button type="submit" form="${id}-form">Save</button>`,
  });
};

const destinationRow = (destination: Destination, index: number, state: DestinationsPageState) => {
  const editId = `edit-dialog-${index}`;
  return html`<tr>
    <td>${moveButtons(destination, index, state.destinations.length)}</td>
    <td>${destinationTitle(destination)}</td>
    <td><code>${destination.path}</code></td>
    <td>${statusPlaceholder(destination.id)}</td>
    <td>
      <div class="actions">
        <button type="button" class="secondary outline small icon" commandfor="${editId}"
          command="show-modal" aria-label="Edit" data-tooltip="Edit">${penLineIcon}</button>
      </div>
      ${editDialog(destination, editId, state.editForm)}
    </td>
  </tr>`;
};

export const destinationsPage = (state: DestinationsPageState) =>
  layout(
    'Destinations',
    html`<h1>Destinations</h1>
      <p>
        The folders the bot offers for downloads, in the order of its buttons. They come from the
        <code>DESTINATIONS</code> environment variable: to add or remove one, change it and restart
        the service.
      </p>
      ${state.notice ? html`<p role="status"><ins>${state.notice}</ins></p>` : ''}
      ${state.error ? html`<p role="alert"><mark>${state.error}</mark></p>` : ''}
      <table>
        <thead>
          <tr><th>Order</th><th>Label</th><th>Path</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          ${state.destinations.map((destination, index) => destinationRow(destination, index, state))}
        </tbody>
      </table>`,
    { username: state.currentUsername, currentPath: '/destinations' },
  );
