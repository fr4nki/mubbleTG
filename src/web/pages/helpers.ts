import { html } from 'hono/html';
import { TorrentClientError } from '../../torrent-client/index.ts';

export const formatDate = (iso: string): string => iso.slice(0, 10);

export const textField = (body: Record<string, unknown>, field: string): string => {
  const value = body[field];
  return typeof value === 'string' ? value : '';
};

const UNEXPECTED_CLIENT_ERROR =
  'The client is unreachable: check the URL and that the client is running';

// Adapters word their errors for people. A refusal carries the client's own message, so it gets
// context.
export const describeTorrentClientError = (error: unknown): string => {
  if (!(error instanceof TorrentClientError)) return UNEXPECTED_CLIENT_ERROR;
  return error.kind === 'rejected'
    ? `The client rejected the request: ${error.message}`
    : error.message;
};

// An "add" form under a list: tucked away while the list has entries, open when it is empty or
// when the form came back with an error.
export const addFormCard = (title: string, open: boolean, form: unknown) => html`<article>
  <details class="add-form" ${open ? 'open' : ''}>
    <summary><strong>${title}</strong></summary>
    ${form}
  </details>
</article>`;
