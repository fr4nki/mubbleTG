import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_TEXTS } from '../../../../telegram/index.ts';
import { BOT_TOKEN, page, post, setupTelegramUsersApp } from './helpers.ts';

test('starts empty and has its own menu item', async () => {
  const { app } = setupTelegramUsersApp();
  const html = await page(app);
  assert.match(html, /No users yet/);
  assert.match(html, /href="\/telegram-users" aria-current="page">Telegram users</);
});

test('adds a user, whom the bot then allows', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  const response = await post(app, '/telegram-users', { telegramId: ' 123456789 ', name: 'Anton' });
  assert.equal(
    response.headers.get('location'),
    '/telegram-users?notice=user-added&name=Anton&notified=no-token',
  );

  const html = await page(app, response.headers.get('location') ?? '');
  assert.match(
    html,
    /Telegram user Anton added. The bot token isn&#39;t set, so they weren&#39;t notified/,
  );
  assert.match(html, /<code>123456789<\/code>/);
  assert.equal(telegramUsers.isAllowed(123456789), true);
});

test('accepts only user IDs Telegram can issue, and keeps what was typed', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  telegramUsers.save({ telegramId: 42, name: 'Taken' });

  const cases: [Record<string, string>, RegExp][] = [
    [{ telegramId: '', name: 'A' }, /Telegram ID must be a number/],
    [{ telegramId: 'abc', name: 'A' }, /Telegram ID must be a number/],
    [{ telegramId: '-1001234567890', name: 'A' }, /belong to groups and channels/],
    [{ telegramId: '0', name: 'A' }, /not a valid Telegram user ID/],
    [{ telegramId: String(2 ** 52), name: 'A' }, /not a valid Telegram user ID/],
    [{ telegramId: '7', name: '   ' }, /Enter a name/],
    [{ telegramId: '7', name: 'x'.repeat(65) }, /up to 64 characters/],
    [{ telegramId: '42', name: 'Again' }, /already added/],
  ];
  for (const [fields, error] of cases) {
    const response = await post(app, '/telegram-users', fields);
    assert.equal(response.status, 422, JSON.stringify(fields));
    const html = await response.text();
    assert.match(html, error);
    assert.match(html, new RegExp(`name="telegramId"[^>]*value="${fields.telegramId}"`));
  }
  assert.deepEqual(
    telegramUsers.list().map((user) => user.telegramId),
    [42],
  );

  const largest = await post(app, '/telegram-users', {
    telegramId: String(2 ** 52 - 1),
    name: 'Max',
  });
  assert.equal(largest.status, 303);
});

test('renames a user and reopens the dialog with the error', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  telegramUsers.save({ telegramId: 42, name: 'Anton' });

  const html = await page(app);
  assert.match(html, /commandfor="rename-dialog-0" command="show-modal">Rename<\/button>/);
  assert.match(
    html,
    /<dialog\s+id="rename-dialog-0">[\s\S]*?action="\/telegram-users\/42\/rename"[\s\S]*?value="Anton"/,
  );

  const empty = await post(app, '/telegram-users/42/rename', { name: ' ' });
  assert.equal(empty.status, 422);
  assert.match(await empty.text(), /<dialog\s+id="rename-dialog-0" open>[\s\S]*?Enter a name/);

  const renamed = await post(app, '/telegram-users/42/rename', { name: 'Anton K' });
  assert.equal(telegramUsers.get(42)?.name, 'Anton K');
  assert.match(await page(app, renamed.headers.get('location') ?? ''), /renamed to Anton K</);

  assert.equal((await post(app, '/telegram-users/7/rename', { name: 'X' })).status, 404);
});

test('deletes a user after confirming in a dialog', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  telegramUsers.save({ telegramId: 42, name: 'Anton' });

  const html = await page(app);
  assert.match(
    html,
    /class="danger small" commandfor="delete-dialog-0" command="show-modal">Delete<\/button>/,
  );
  assert.match(
    html,
    /<dialog\s+id="delete-dialog-0">[\s\S]*?action="\/telegram-users\/42\/delete"/,
  );

  const removed = await post(app, '/telegram-users/42/delete');
  assert.equal(removed.headers.get('location'), '/telegram-users?notice=user-removed&name=Anton');
  assert.equal(telegramUsers.isAllowed(42), false);

  const again = await post(app, '/telegram-users/42/delete');
  assert.equal(again.status, 404);
  assert.match(await again.text(), /no longer exists/);
  assert.equal((await post(app, '/telegram-users/not-a-number/delete')).status, 404);
});

test('greets a newly added user in Telegram when the bot token is set', async () => {
  const { app, sentMessages } = setupTelegramUsersApp({ botToken: BOT_TOKEN });
  const response = await post(app, '/telegram-users', { telegramId: '42', name: 'Anton' });

  assert.deepEqual(sentMessages, [{ token: BOT_TOKEN, chatId: 42, text: BOT_TEXTS.accessGranted }]);
  assert.match(
    await page(app, response.headers.get('location') ?? ''),
    /Telegram user Anton added and notified in Telegram/,
  );
});

test('explains why a newly added user was not notified', async () => {
  const cases: [Parameters<typeof setupTelegramUsersApp>[0], RegExp][] = [
    [
      { botToken: BOT_TOKEN, sendResult: { ok: false, reason: 'not-started' } },
      /haven&#39;t started the bot yet/,
    ],
    [
      { botToken: BOT_TOKEN, sendResult: { ok: false, reason: 'unreachable' } },
      /notification failed: Telegram is unreachable/,
    ],
    [
      { botToken: BOT_TOKEN, sendResult: { ok: false, reason: 'invalid-token' } },
      /notification failed: the bot token was rejected/,
    ],
    [{}, /bot token isn&#39;t set/],
  ];
  for (const [setup, notice] of cases) {
    const { app, telegramUsers } = setupTelegramUsersApp(setup);
    const response = await post(app, '/telegram-users', { telegramId: '42', name: 'Anton' });
    assert.equal(response.status, 303);
    assert.equal(telegramUsers.isAllowed(42), true);
    assert.match(await page(app, response.headers.get('location') ?? ''), notice);
  }
});

test('does not message anyone on rename', async () => {
  const { app, telegramUsers, sentMessages } = setupTelegramUsersApp({ botToken: BOT_TOKEN });
  telegramUsers.save({ telegramId: 42, name: 'Anton' });
  await post(app, '/telegram-users/42/rename', { name: 'Anton K' });
  assert.deepEqual(sentMessages, []);
});

test('shows the add form open only while the list is empty or after an error', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  const openForm = /<details class="add-form" open>\s*<summary><strong>Add Telegram user<\/strong>/;
  assert.match(await page(app), openForm);

  telegramUsers.save({ telegramId: 42, name: 'Anton' });
  assert.match(
    await page(app),
    /<details class="add-form" >\s*<summary><strong>Add Telegram user<\/strong>/,
  );

  const failed = await post(app, '/telegram-users', { telegramId: 'abc', name: 'A' });
  assert.match(await failed.text(), openForm);
});

const request = { telegramId: 7, name: 'Maria Ivanova', username: 'maria' };

test('shows access requests above the users and counts them in the menu on every page', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  telegramUsers.save({ telegramId: 42, name: 'Anton' });
  telegramUsers.request(request);
  telegramUsers.request({ telegramId: 8, name: 'Bob', username: undefined });

  const html = await page(app);
  assert.match(
    html,
    /<h2>Access requests<\/h2>[\s\S]*<code>7<\/code>[\s\S]*<h2>Users<\/h2>[\s\S]*<code>42<\/code>/,
  );
  assert.match(html, /Maria Ivanova \(<a href="https:\/\/t.me\/maria"[^>]*>@maria<\/a>\)/);
  assert.match(html, /commandfor="allow-request-0" command="show-modal">Allow<\/button>/);
  assert.match(
    html,
    /<dialog\s+id="allow-request-0">[\s\S]*?action="\/telegram-users\/7\/allow"[\s\S]*?value="Maria Ivanova"/,
  );
  assert.match(html, /<dialog\s+id="block-request-0">[\s\S]*?action="\/telegram-users\/7\/block"/);
  assert.match(html, /<dialog\s+id="delete-request-1">[\s\S]*?Delete the request from Bob\?/);
  assert.match(html, />Telegram users \(2\)<\/a>/);
  assert.match(await page(app, '/torrent-history'), />Telegram users \(2\)<\/a>/);
  // The users table holds only the decided ones.
  assert.match(html, /<td>Allowed<\/td>/);
});

test('allows a request under the chosen name and tells them in Telegram', async () => {
  const { app, telegramUsers, sentMessages } = setupTelegramUsersApp({ botToken: BOT_TOKEN });
  telegramUsers.request(request);

  const response = await post(app, '/telegram-users/7/allow', { name: 'Wife' });
  assert.equal(
    response.headers.get('location'),
    '/telegram-users?notice=user-allowed&name=Wife&notified=sent',
  );
  assert.equal(telegramUsers.isAllowed(7), true);
  assert.equal(telegramUsers.get(7)?.name, 'Wife');
  assert.deepEqual(sentMessages, [{ token: BOT_TOKEN, chatId: 7, text: BOT_TEXTS.accessGranted }]);

  const html = await page(app, response.headers.get('location') ?? '');
  assert.match(html, /Telegram user Wife allowed and notified in Telegram/);
  assert.doesNotMatch(html, /Access requests/);
  assert.match(html, />Telegram users<\/a>/);
});

test('reopens the Allow dialog when the name is empty', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  telegramUsers.request(request);
  const response = await post(app, '/telegram-users/7/allow', { name: '  ' });
  assert.equal(response.status, 422);
  assert.match(await response.text(), /<dialog\s+id="allow-request-0" open>[\s\S]*?Enter a name/);
  assert.equal(telegramUsers.get(7)?.status, 'waiting');
});

test('blocks a request without a word to them, and allows them later', async () => {
  const { app, telegramUsers, sentMessages } = setupTelegramUsersApp({ botToken: BOT_TOKEN });
  telegramUsers.request(request);

  const blocked = await post(app, '/telegram-users/7/block');
  assert.equal(
    blocked.headers.get('location'),
    '/telegram-users?notice=user-blocked&name=Maria+Ivanova',
  );
  assert.equal(telegramUsers.get(7)?.status, 'blocked');
  assert.deepEqual(sentMessages, []);

  const html = await page(app, blocked.headers.get('location') ?? '');
  assert.match(html, /Telegram user Maria Ivanova blocked: the bot ignores them now/);
  assert.match(html, /<td>Blocked<\/td>/);
  assert.match(html, /commandfor="allow-dialog-0" command="show-modal">Allow<\/button>/);
  assert.match(html, /<dialog\s+id="delete-dialog-0">[\s\S]*?The block goes with it/);

  // A blocked user keeps their name when allowed again.
  const allowed = await post(app, '/telegram-users/7/allow');
  assert.equal(
    allowed.headers.get('location'),
    '/telegram-users?notice=user-allowed&name=Maria+Ivanova&notified=sent',
  );
  assert.equal(telegramUsers.isAllowed(7), true);
  assert.equal(sentMessages.length, 1);
});

test('blocks an allowed user, whose rename keeps them blocked', async () => {
  const { app, telegramUsers, sentMessages } = setupTelegramUsersApp({ botToken: BOT_TOKEN });
  telegramUsers.save({ telegramId: 42, name: 'Anton' });
  assert.match(
    await page(app),
    /<dialog\s+id="block-dialog-0">[\s\S]*?Block Anton\?[\s\S]*?stop accepting torrents/,
  );

  await post(app, '/telegram-users/42/block');
  await post(app, '/telegram-users/42/rename', { name: 'Anton K' });
  assert.equal(telegramUsers.get(42)?.status, 'blocked');
  assert.equal(telegramUsers.get(42)?.name, 'Anton K');
  assert.deepEqual(sentMessages, []);

  assert.equal((await post(app, '/telegram-users/7/block')).status, 404);
  assert.equal((await post(app, '/telegram-users/7/allow')).status, 404);
});

test('adding someone by hand allows a waiting or blocked ID under the typed name', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  telegramUsers.request(request);
  telegramUsers.request({ telegramId: 8, name: 'Bob', username: undefined });
  telegramUsers.setStatus(8, 'blocked');

  const cases: [number, string][] = [
    [7, 'Wife'],
    [8, 'Bob B'],
  ];
  for (const [telegramId, name] of cases) {
    const response = await post(app, '/telegram-users', { telegramId: String(telegramId), name });
    assert.equal(response.status, 303);
    assert.equal(telegramUsers.get(telegramId)?.status, 'allowed');
    assert.equal(telegramUsers.get(telegramId)?.name, name);
  }
});

test('deletes a request, so a new /start can ask again', async () => {
  const { app, telegramUsers } = setupTelegramUsersApp();
  telegramUsers.request(request);
  await post(app, '/telegram-users/7/delete');
  assert.equal(telegramUsers.get(7), undefined);
  assert.equal(telegramUsers.request(request), 'recorded');
});
