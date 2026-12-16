import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layout } from '../layout.ts';

const render = async (...args: Parameters<typeof layout>) => String(await layout(...args));

test('loads the theme script before first paint on every page', async () => {
  for (const options of [{}, { header: false }]) {
    const page = await render('Title', 'content', options);
    assert.match(page, /<head>[\s\S]*<script src="\/static\/theme\.js"><\/script>[\s\S]*<\/head>/);
    assert.match(page, /global\.css">\s*<link rel="stylesheet" href="\/static\/app\.css">/);
  }
});

test('links the favicon, the touch icon and the web manifest', async () => {
  const page = await render('Title', 'content');
  assert.match(
    page,
    /<head>[\s\S]*<link rel="icon" href="\/favicon\.ico" sizes="any">[\s\S]*<\/head>/,
  );
  assert.match(page, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/);
  assert.match(page, /<link rel="manifest" href="\/manifest\.webmanifest">/);
});

test('shows the username and log out only for a signed-in admin', async () => {
  const anonymous = await render('Title', 'content');
  assert.doesNotMatch(anonymous, /Log out/);

  const signedIn = await render('Title', 'content', { username: 'anton' });
  assert.match(
    signedIn,
    /<header[\s\S]*anton[\s\S]*aria-label="Log out" data-tooltip="Log out"[^>]*><svg[\s\S]*<\/header>/,
  );
});

test('every page ends with a footer: the theme switcher on the left, GitHub on the right', async () => {
  for (const options of [{}, { header: false }]) {
    const page = await render('Title', 'content', options);
    assert.match(
      page,
      /<\/main>\s*<footer class="container app-footer">\s*<div role="group" class="theme-switcher"[\s\S]*<a href="https:\/\/github\.com\/fr4nki\/mubbleTG"[^>]*><svg[\s\S]*<\/svg>GitHub<\/a>\s*<\/footer>/,
    );
    for (const mode of ['auto', 'light', 'dark']) {
      assert.match(page, new RegExp(`data-theme-option="${mode}"`));
    }
  }
});

test('puts the logo and controls above a divider and the menu below it', async () => {
  const page = await render('Title', 'content', { currentPath: '/web-admins' });
  assert.match(
    page,
    /class="brand">\s*<img src="\/favicon-192\.png" alt="" width="64" height="64">\s*<span class="brand-text"><strong>mubbleTG<\/strong><small>Telegram to torrent client bridge<\/small><\/span>/,
  );
  assert.match(
    page,
    /mubbleTG[\s\S]*<hr>\s*<nav class="main-nav">[\s\S]*href="\/torrent-history"[\s\S]*href="\/connections"[\s\S]*href="\/web-admins" aria-current="page"/,
  );
});

test('renders no header when asked, e.g. on the login page', async () => {
  const page = await render('Sign in', 'content', { header: false });
  assert.doesNotMatch(page, /<header/);
  assert.doesNotMatch(page, /class="brand"/);
});
