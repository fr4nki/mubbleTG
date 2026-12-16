import { html } from 'hono/html';
import { layout } from '../layout/index.ts';

export const loginPage = ({ next, error }: { next: string; error?: string }) =>
  layout(
    'Sign in',
    html`<article class="login">
      <img class="login-logo" src="/favicon-192.png" alt="" width="96" height="96">
      <h1>mubbleTG</h1>
      <form method="post" action="/login">
        <input type="hidden" name="next" value="${next}">
        <label>
          Username
          <input name="username" autocomplete="username" required autofocus>
        </label>
        <label>
          Password
          <input type="password" name="password" autocomplete="current-password" required>
        </label>
        ${error ? html`<p role="alert"><mark>${error}</mark></p>` : ''}
        <button type="submit">Sign in</button>
      </form>
    </article>`,
    { header: false },
  );
