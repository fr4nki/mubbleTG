import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loginAs, newAdmin, page, post, setupWebAdminsApp } from './helpers.ts';

test('marks the main admin with a crown and offers no actions for it', async () => {
  const { app } = await setupWebAdminsApp();
  const cookie = await loginAs(app, 'anton', 'main-secret');
  const html = await page(app, cookie);

  assert.match(
    html,
    /data-tooltip="Main admin[^"]*"><svg[\s\S]*?<\/svg><\/span>\s*anton\s*<small>\(you\)<\/small>/,
  );
  assert.match(html, /Managed via environment variables<\/small>/);
  assert.doesNotMatch(html, /\/web-admins\/anton\/(delete|password)/);
});

test('adds an admin, who can then sign in', async () => {
  const { app } = await setupWebAdminsApp();
  const cookie = await loginAs(app, 'anton', 'main-secret');

  const response = await post(app, '/web-admins', newAdmin('bob'), cookie);
  assert.equal(response.headers.get('location'), '/web-admins?notice=admin-created&username=bob');
  const redirected = await app.request(response.headers.get('location') ?? '', {
    headers: { Cookie: cookie },
  });
  assert.match(await redirected.text(), /Web admin bob added/);
  assert.notEqual(await loginAs(app, 'bob', 'bob-secret!'), '');
});

test('validates the new admin form', async () => {
  const { app } = await setupWebAdminsApp();
  const cookie = await loginAs(app, 'anton', 'main-secret');
  await post(app, '/web-admins', newAdmin('bob'), cookie);

  const cases: [Record<string, string>, RegExp][] = [
    [newAdmin('bob'), /already taken/],
    [newAdmin('Bob Smith'), /Username: 3–32 characters/],
    [newAdmin('eve', 'short'), /at least 8 characters/],
    [{ ...newAdmin('eve'), passwordConfirm: 'different!' }, /Passwords do not match/],
  ];
  for (const [fields, error] of cases) {
    const response = await post(app, '/web-admins', fields, cookie);
    assert.equal(response.status, 422);
    assert.match(await response.text(), error);
  }
});

test('changing a password signs the admin out everywhere except the current session', async () => {
  const { app } = await setupWebAdminsApp();
  const anton = await loginAs(app, 'anton', 'main-secret');
  await post(app, '/web-admins', newAdmin('bob'), anton);
  const bobElsewhere = await loginAs(app, 'bob', 'bob-secret!');
  const bobHere = await loginAs(app, 'bob', 'bob-secret!');

  const change = { password: 'bob-new-secret', passwordConfirm: 'bob-new-secret' };
  const response = await post(app, '/web-admins/bob/password', change, bobHere);
  assert.equal(response.status, 303);

  assert.equal((await app.request('/web-admins', { headers: { Cookie: bobHere } })).status, 200);
  assert.equal(
    (await app.request('/web-admins', { headers: { Cookie: bobElsewhere } })).status,
    303,
  );
  assert.notEqual(await loginAs(app, 'bob', 'bob-new-secret'), '');
});

test('refuses to change the main admin password', async () => {
  const { app } = await setupWebAdminsApp();
  const cookie = await loginAs(app, 'anton', 'main-secret');
  const change = { password: 'new-secret!', passwordConfirm: 'new-secret!' };
  const response = await post(app, '/web-admins/anton/password', change, cookie);
  assert.equal(response.status, 422);
  // The old password still works. A failed login would throttle the next one, so only this is tried.
  assert.notEqual(await loginAs(app, 'anton', 'main-secret'), '');
});

test('deletes other admins, but not the main admin and not yourself', async () => {
  const { app } = await setupWebAdminsApp();
  const anton = await loginAs(app, 'anton', 'main-secret');
  await post(app, '/web-admins', newAdmin('bob'), anton);
  await post(app, '/web-admins', newAdmin('eve'), anton);
  const bob = await loginAs(app, 'bob', 'bob-secret!');
  const eve = await loginAs(app, 'eve', 'bob-secret!');

  assert.doesNotMatch(await page(app, bob), /\/web-admins\/bob\/delete/);
  assert.equal((await post(app, '/web-admins/anton/delete', {}, bob)).status, 403);
  const self = await post(app, '/web-admins/bob/delete', {}, bob);
  assert.equal(self.status, 403);
  assert.match(await self.text(), /You cannot delete yourself/);
  const missing = await post(app, '/web-admins/ghost/delete', {}, bob);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /no longer exists/);

  const removed = await post(app, '/web-admins/eve/delete', {}, bob);
  assert.equal(removed.headers.get('location'), '/web-admins?notice=admin-removed&username=eve');
  assert.equal((await app.request('/web-admins', { headers: { Cookie: eve } })).status, 303);
  const after = await app.request(removed.headers.get('location') ?? '', {
    headers: { Cookie: bob },
  });
  const afterHtml = await after.text();
  assert.match(afterHtml, /Web admin eve removed/);
  assert.doesNotMatch(afterHtml, />\s*eve\s*</);
});

test('warns that accounts are unused while authentication is disabled', async () => {
  const { app } = await setupWebAdminsApp({ authEnabled: false });
  assert.match(await page(app, ''), /Authentication is disabled/);
});

test('opens both actions in dialogs and reopens the password dialog with its error', async () => {
  const { app } = await setupWebAdminsApp();
  const cookie = await loginAs(app, 'anton', 'main-secret');
  await post(app, '/web-admins', newAdmin('bob'), cookie);

  const html = await page(app, cookie);
  assert.match(
    html,
    /<div class="actions">\s*<button[^>]*commandfor="password-dialog-1" command="show-modal">Change password<\/button>\s*<button[^>]*class="danger small" commandfor="delete-dialog-1" command="show-modal">Delete<\/button>\s*<\/div>/,
  );
  assert.match(html, /<dialog id="password-dialog-1">/);
  assert.match(
    html,
    /<dialog id="delete-dialog-1">[\s\S]*?action="\/web-admins\/bob\/delete"[\s\S]*?class="danger">Delete<\/button>/,
  );
  assert.doesNotMatch(html, /hx-confirm/);

  const mismatch = { password: 'bob-new-secret', passwordConfirm: 'something-else' };
  const response = await post(app, '/web-admins/bob/password', mismatch, cookie);
  const rerendered = await response.text();
  assert.match(rerendered, /<dialog id="password-dialog-1" open>/);
  assert.match(rerendered, /<dialog id="delete-dialog-1">/);
  assert.match(rerendered, /Passwords do not match/);
});

test('is called Web admins, so it is not confused with Telegram users', async () => {
  const { app } = await setupWebAdminsApp();
  const cookie = await loginAs(app, 'anton', 'main-secret');
  const html = await page(app, cookie);
  assert.match(html, /<title>Web admins · mubbleTG<\/title>/);
  assert.match(html, /<h1>Web admins<\/h1>\s*<p>\s*Accounts that can sign in to this web UI/);
  assert.match(html, /href="\/web-admins" aria-current="page">Web admins</);
});

test('keeps the add form tucked away, but opens it with an error', async () => {
  const { app } = await setupWebAdminsApp();
  const cookie = await loginAs(app, 'anton', 'main-secret');
  assert.match(
    await page(app, cookie),
    /<details class="add-form" >\s*<summary><strong>Add web admin<\/strong><\/summary>\s*<form\s+method="post" action="\/web-admins">/,
  );

  const failed = await post(app, '/web-admins', newAdmin('x'), cookie);
  assert.match(
    await failed.text(),
    /<details class="add-form" open>\s*<summary><strong>Add web admin<\/strong>/,
  );
});
