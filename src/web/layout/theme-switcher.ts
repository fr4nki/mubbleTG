import { html } from 'hono/html';

export const themeSwitcher = html`<div role="group" class="theme-switcher" aria-label="Theme" style="margin-bottom: 0">
  <button type="button" class="secondary outline small" data-theme-option="auto">Auto</button>
  <button type="button" class="secondary outline small" data-theme-option="light">Light</button>
  <button type="button" class="secondary outline small" data-theme-option="dark">Dark</button>
</div>`;
