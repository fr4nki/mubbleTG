import { html } from 'hono/html';
import type { ModalOptions } from './types.ts';

// Opened with command="show-modal"; rendered already open when the server returns an error for it.
export const modal = ({ id, title, action, open, body, submit }: ModalOptions) =>
  html`<dialog id="${id}"${open ? ' open' : ''}>
  <article>
    <header>
      <button type="button" aria-label="Close" rel="prev" commandfor="${id}" command="close"></button>
      <p><strong>${title}</strong></p>
    </header>
    <form id="${id}-form" method="post" action="${action}">${body}</form>
    <footer>
      <button type="button" class="secondary" commandfor="${id}" command="close">Cancel</button>
      ${submit}
    </footer>
  </article>
</dialog>`;
