import { html } from 'hono/html';
import type { TelegramUser } from '../../../database/index.ts';
import { layout } from '../../layout/index.ts';
import { modal } from '../../modal/index.ts';
import { addFormCard, formatDate } from '../helpers.ts';
import type { TelegramUsersPageState } from './types.ts';

const nameInput = (value: string) =>
  html`<input name="name" aria-label="Name" autocomplete="off" required maxlength="64" value="${value}">`;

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
    body: html`${nameInput(failed?.name ?? user.name)}
      ${failed ? html`<p role="alert"><mark>${failed.error}</mark></p>` : ''}`,
    submit: html`<button type="submit" form="${id}-form">Save</button>`,
  });
};

const deleteDialog = (user: TelegramUser, id: string) =>
  modal({
    id,
    title: `Delete ${user.name}?`,
    action: `/telegram-users/${user.telegramId}/delete`,
    open: false,
    body: html`<p>The bot will stop accepting torrents from Telegram ID ${user.telegramId}.</p>`,
    submit: html`<button type="submit" form="${id}-form" class="danger">Delete</button>`,
  });

const userRow = (user: TelegramUser, index: number, state: TelegramUsersPageState) => {
  const renameId = `rename-dialog-${index}`;
  const deleteId = `delete-dialog-${index}`;
  return html`<tr>
    <td><code>${user.telegramId}</code></td>
    <td>${user.name}</td>
    <td>${formatDate(user.createdAt)}</td>
    <td>
      <div class="actions">
        <button type="button" class="secondary outline small" commandfor="${renameId}" command="show-modal">Rename</button>
        <button type="button" class="danger small" commandfor="${deleteId}" command="show-modal">Delete</button>
      </div>
      ${renameDialog(user, renameId, state.renameForm)}
      ${deleteDialog(user, deleteId)}
    </td>
  </tr>`;
};

const emptyRow = html`<tr>
  <td colspan="4"><small>No users yet: the bot ignores everyone until you add someone.</small></td>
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
    ${form ? html`<p role="alert"><mark>${form.error}</mark></p>` : ''}
    <button type="submit">Add Telegram user</button>
  </form>`;

export const telegramUsersPage = (state: TelegramUsersPageState) =>
  layout(
    'Telegram users',
    html`<h1>Telegram users</h1>
      <p>Only these Telegram accounts can send torrents to the bot.</p>
      ${state.notice ? html`<p role="status"><ins>${state.notice}</ins></p>` : ''}
      ${state.error ? html`<p role="alert"><mark>${state.error}</mark></p>` : ''}
      <table>
        <thead>
          <tr><th>Telegram ID</th><th>Name</th><th>Added</th><th></th></tr>
        </thead>
        <tbody>
          ${state.users.length > 0 ? state.users.map((user, index) => userRow(user, index, state)) : emptyRow}
        </tbody>
      </table>
      ${addFormCard('Add Telegram user', state.users.length === 0 || state.createForm !== undefined, createForm(state.createForm))}`,
    { username: state.currentUsername, currentPath: '/telegram-users' },
  );
