import { html } from 'hono/html';
import type { TelegramUser } from '../../../database/index.ts';
import { layout } from '../../layout/index.ts';
import { modal } from '../../modal/index.ts';
import { addFormCard, formatDate } from '../helpers.ts';
import type { TelegramUsersPageState } from './types.ts';

const nameInput = (value: string) =>
  html`<input name="name" aria-label="Name" autocomplete="off" required maxlength="64" value="${value}">`;

const formError = (error: string | undefined) =>
  error ? html`<p role="alert"><mark>${error}</mark></p>` : '';

const nameCell = (user: TelegramUser) =>
  html`${user.name}${
    user.username
      ? html` (<a href="https://t.me/${user.username}" target="_blank" rel="noopener noreferrer">@${user.username}</a>)`
      : ''
  }`;

const dialogButton = (id: string, label: string, kind: 'primary' | 'secondary' | 'danger') => {
  const classes = {
    primary: 'small',
    secondary: 'secondary outline small',
    danger: 'danger small',
  };
  return html`<button type="button" class="${classes[kind]}" commandfor="${id}" command="show-modal">${label}</button>`;
};

const renameDialog = (
  user: TelegramUser,
  id: string,
  form: TelegramUsersPageState['renameForm'],
) => {
  const failed = form?.telegramId === user.telegramId ? form : undefined;
  return modal({
    id,
    title: `Rename ${user.name}`,
    action: `/telegram-users/${user.telegramId}/rename`,
    open: failed !== undefined,
    body: html`${nameInput(failed?.name ?? user.name)} ${formError(failed?.error)}`,
    submit: html`<button type="submit" form="${id}-form">Save</button>`,
  });
};

// A request is allowed under a name that can still be changed here.
const allowRequestDialog = (
  user: TelegramUser,
  id: string,
  form: TelegramUsersPageState['allowForm'],
) => {
  const failed = form?.telegramId === user.telegramId ? form : undefined;
  return modal({
    id,
    title: `Allow ${user.name}?`,
    action: `/telegram-users/${user.telegramId}/allow`,
    open: failed !== undefined,
    body: html`${nameInput(failed?.name ?? user.name)} ${formError(failed?.error)}
      <p>The bot will accept torrents from them and tell them so in Telegram.</p>`,
    submit: html`<button type="submit" form="${id}-form">Allow</button>`,
  });
};

const allowBlockedDialog = (user: TelegramUser, id: string) =>
  modal({
    id,
    title: `Allow ${user.name}?`,
    action: `/telegram-users/${user.telegramId}/allow`,
    open: false,
    body: html`<p>The bot will accept torrents from Telegram ID ${user.telegramId} again and tell them so in Telegram.</p>`,
    submit: html`<button type="submit" form="${id}-form">Allow</button>`,
  });

const blockText = ({ status, telegramId }: TelegramUser): string =>
  status === 'allowed'
    ? `The bot will stop accepting torrents from Telegram ID ${telegramId} and ignore it, /start included. They won't be told, and you can allow them again later.`
    : `The bot will ignore Telegram ID ${telegramId}, /start included. They won't be told, and you can allow them later.`;

const blockDialog = (user: TelegramUser, id: string) =>
  modal({
    id,
    title: `Block ${user.name}?`,
    action: `/telegram-users/${user.telegramId}/block`,
    open: false,
    body: html`<p>${blockText(user)}</p>`,
    submit: html`<button type="submit" form="${id}-form" class="danger">Block</button>`,
  });

const DELETE_TEXTS: Record<TelegramUser['status'], string> = {
  waiting: 'The request is removed.',
  allowed: 'The bot will stop accepting torrents from them.',
  blocked: 'The block goes with it.',
};

const deleteDialog = (user: TelegramUser, id: string) =>
  modal({
    id,
    title:
      user.status === 'waiting' ? `Delete the request from ${user.name}?` : `Delete ${user.name}?`,
    action: `/telegram-users/${user.telegramId}/delete`,
    open: false,
    body: html`<p>${DELETE_TEXTS[user.status]} If Telegram ID ${user.telegramId} sends /start again, it shows up as a new request.</p>`,
    submit: html`<button type="submit" form="${id}-form" class="danger">Delete</button>`,
  });

const requestRow = (user: TelegramUser, index: number, state: TelegramUsersPageState) => {
  const allowId = `allow-request-${index}`;
  const blockId = `block-request-${index}`;
  const deleteId = `delete-request-${index}`;
  return html`<tr>
    <td><code>${user.telegramId}</code></td>
    <td>${nameCell(user)}</td>
    <td>${formatDate(user.createdAt)}</td>
    <td>
      <div class="actions">
        ${dialogButton(allowId, 'Allow', 'primary')}
        ${dialogButton(blockId, 'Block', 'secondary')}
        ${dialogButton(deleteId, 'Delete', 'danger')}
      </div>
      ${allowRequestDialog(user, allowId, state.allowForm)}
      ${blockDialog(user, blockId)}
      ${deleteDialog(user, deleteId)}
    </td>
  </tr>`;
};

const requestsSection = (requests: TelegramUser[], state: TelegramUsersPageState) =>
  requests.length === 0
    ? ''
    : html`<h2>Access requests</h2>
      <p>They sent /start to the bot, which doesn't answer them until you allow them.</p>
      <table>
        <thead>
          <tr><th>Telegram ID</th><th>Name</th><th>Requested</th><th></th></tr>
        </thead>
        <tbody>
          ${requests.map((user, index) => requestRow(user, index, state))}
        </tbody>
      </table>`;

const userRow = (user: TelegramUser, index: number, state: TelegramUsersPageState) => {
  const renameId = `rename-dialog-${index}`;
  const statusId = `${user.status === 'blocked' ? 'allow' : 'block'}-dialog-${index}`;
  const deleteId = `delete-dialog-${index}`;
  const blocked = user.status === 'blocked';
  return html`<tr>
    <td><code>${user.telegramId}</code></td>
    <td>${nameCell(user)}</td>
    <td>${blocked ? 'Blocked' : 'Allowed'}</td>
    <td>${formatDate(user.createdAt)}</td>
    <td>
      <div class="actions">
        ${dialogButton(renameId, 'Rename', 'secondary')}
        ${blocked ? dialogButton(statusId, 'Allow', 'primary') : dialogButton(statusId, 'Block', 'secondary')}
        ${dialogButton(deleteId, 'Delete', 'danger')}
      </div>
      ${renameDialog(user, renameId, state.renameForm)}
      ${blocked ? allowBlockedDialog(user, statusId) : blockDialog(user, statusId)}
      ${deleteDialog(user, deleteId)}
    </td>
  </tr>`;
};

const emptyRow = html`<tr>
  <td colspan="5"><small>No users yet: the bot ignores everyone until you add someone or allow a request.</small></td>
</tr>`;

const createForm = (form: TelegramUsersPageState['createForm']) => html`<form
    method="post" action="/telegram-users">
    <div class="grid">
      <label>
        Telegram ID
        <input name="telegramId" inputmode="numeric" autocomplete="off" required value="${form?.telegramId ?? ''}">
      </label>
      <label>
        Name
        ${nameInput(form?.name ?? '')}
      </label>
    </div>
    ${formError(form?.error)}
    <button type="submit">Add Telegram user</button>
  </form>`;

export const telegramUsersPage = (state: TelegramUsersPageState) => {
  const requests = state.users.filter((user) => user.status === 'waiting');
  const users = state.users.filter((user) => user.status !== 'waiting');
  return layout(
    'Telegram users',
    html`<h1>Telegram users</h1>
      <p>Only allowed Telegram accounts can send torrents to the bot.</p>
      ${state.notice ? html`<p role="status"><ins>${state.notice}</ins></p>` : ''}
      ${state.error ? html`<p role="alert"><mark>${state.error}</mark></p>` : ''}
      ${requestsSection(requests, state)}
      ${requests.length > 0 ? html`<h2>Users</h2>` : ''}
      <table>
        <thead>
          <tr><th>Telegram ID</th><th>Name</th><th>Status</th><th>Added</th><th></th></tr>
        </thead>
        <tbody>
          ${users.length > 0 ? users.map((user, index) => userRow(user, index, state)) : emptyRow}
        </tbody>
      </table>
      ${addFormCard('Add Telegram user', users.length === 0 || state.createForm !== undefined, createForm(state.createForm))}`,
    { ...state.header, currentPath: '/telegram-users' },
  );
};
