import { html } from 'hono/html';
import type { AdminSummary } from '../../../auth/index.ts';
import { crownIcon } from '../../icons/index.ts';
import { layout } from '../../layout/index.ts';
import { modal } from '../../modal/index.ts';
import { addFormCard, formatDate } from '../helpers.ts';
import type { WebAdminsPageState } from './types.ts';

const passwordFields = html`<input type="password" name="password" placeholder="New password"
    autocomplete="new-password" required minlength="8">
  <input type="password" name="passwordConfirm" placeholder="Repeat password"
    autocomplete="new-password" required minlength="8">`;

const changePasswordDialog = (username: string, id: string, error: string | undefined) =>
  modal({
    id,
    title: `Change password for ${username}`,
    action: `/web-admins/${encodeURIComponent(username)}/password`,
    open: error !== undefined,
    body: html`${passwordFields}${error ? html`<p role="alert"><mark>${error}</mark></p>` : ''}`,
    submit: html`<button type="submit" form="${id}-form">Save password</button>`,
  });

const deleteDialog = (username: string, id: string) =>
  modal({
    id,
    title: `Delete web admin ${username}?`,
    action: `/web-admins/${encodeURIComponent(username)}/delete`,
    open: false,
    body: html`<p>They will be signed out and lose access to the web UI.</p>`,
    submit: html`<button type="submit" form="${id}-form" class="danger">Delete</button>`,
  });

const adminActions = (admin: AdminSummary, index: number, state: WebAdminsPageState) => {
  if (admin.isMain) {
    return html`<div class="actions"><small>Managed via environment variables</small></div>`;
  }

  const passwordDialogId = `password-dialog-${index}`;
  const deleteDialogId = `delete-dialog-${index}`;
  const passwordError =
    state.passwordForm?.username === admin.username ? state.passwordForm.error : undefined;
  const canDelete = admin.username !== state.currentUsername;

  return html`<div class="actions">
      <button type="button" class="secondary outline small" commandfor="${passwordDialogId}" command="show-modal">Change password</button>
      ${
        canDelete
          ? html`<button type="button" class="danger small" commandfor="${deleteDialogId}" command="show-modal">Delete</button>`
          : ''
      }
    </div>
    ${changePasswordDialog(admin.username, passwordDialogId, passwordError)}
    ${canDelete ? deleteDialog(admin.username, deleteDialogId) : ''}`;
};

const adminRow = (admin: AdminSummary, index: number, state: WebAdminsPageState) => html`<tr>
  <td>
    ${
      admin.isMain
        ? html`<span data-placement="right" data-tooltip="Main admin, managed via environment variables">${crownIcon}</span>`
        : ''
    }
    ${admin.username}
    ${admin.username === state.currentUsername ? html`<small>(you)</small>` : ''}
  </td>
  <td>${formatDate(admin.createdAt)}</td>
  <td>${adminActions(admin, index, state)}</td>
</tr>`;

const createForm = (form: WebAdminsPageState['createForm']) => html`<form
    method="post" action="/web-admins">
    <label>
      Username
      <input name="username" autocomplete="off" required value="${form?.username ?? ''}">
    </label>
    <div class="grid">${passwordFields}</div>
    ${form?.error ? html`<p role="alert"><mark>${form.error}</mark></p>` : ''}
    <button type="submit">Add web admin</button>
  </form>`;

export const webAdminsPage = (state: WebAdminsPageState) =>
  layout(
    'Web admins',
    html`<h1>Web admins</h1>
      <p>
        Accounts that can sign in to this web UI. The main admin comes from environment variables
        and can't be changed or deleted here.
      </p>
      ${
        state.authEnabled
          ? ''
          : html`<p role="alert"><mark>Authentication is disabled: these accounts are not used until AUTH_ENABLED=true.</mark></p>`
      }
      ${state.notice ? html`<p role="status"><ins>${state.notice}</ins></p>` : ''}
      ${state.error ? html`<p role="alert"><mark>${state.error}</mark></p>` : ''}
      <table>
        <thead>
          <tr><th>Username</th><th>Added</th><th></th></tr>
        </thead>
        <tbody>
          ${state.admins.map((admin, index) => adminRow(admin, index, state))}
        </tbody>
      </table>
      ${addFormCard('Add web admin', state.admins.length === 0 || state.createForm !== undefined, createForm(state.createForm))}`,
    { username: state.currentUsername, currentPath: '/web-admins' },
  );
