import { html } from 'hono/html';
import { linkHorizontalIcon } from '../icons/index.ts';
import { REPOSITORY_URL } from './constants.ts';
import { themeSwitcher } from './theme-switcher.ts';

export const footer = html`<footer class="container app-footer">
  ${themeSwitcher}
  <a href="${REPOSITORY_URL}" class="secondary" target="_blank" rel="noopener noreferrer">${linkHorizontalIcon}GitHub</a>
</footer>`;
