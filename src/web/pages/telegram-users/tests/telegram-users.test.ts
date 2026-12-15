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
