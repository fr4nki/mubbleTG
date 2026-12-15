import { html } from 'hono/html';
import { TorrentClientError, type TorrentClientErrorKind } from '../../torrent-client/index.ts';

export const formatDate = (iso: string): string => iso.slice(0, 10);

export const textField = (body: Record<string, unknown>, field: string): string => {
  const value = body[field];
  return typeof value === 'string' ? value : '';
};

const CLIENT_ERRORS: Record<TorrentClientErrorKind, string> = {
  unreachable: 'The client is unreachable: check the URL and that the client is running',
  unauthorized: 'Invalid username or password',
  unsupported: 'Transmission 4.1 or newer is required',
  rejected: 'The client rejected the request',
};

export const describeTorrentClientError = (error: unknown): string => {
  if (!(error instanceof TorrentClientError)) return CLIENT_ERRORS.unreachable;
  return error.kind === 'rejected'
    ? `${CLIENT_ERRORS.rejected}: ${error.message}`
    : CLIENT_ERRORS[error.kind];
};

// An "add" form under a list: tucked away while the list has entries, open when it is empty or
// when the form came back with an error.
export const addFormCard = (title: string, open: boolean, form: unknown) => html`<article>
  <details class="add-form" ${open ? 'open' : ''}>
    <summary><strong>${title}</strong></summary>
    ${form}
  </details>
</article>`;
