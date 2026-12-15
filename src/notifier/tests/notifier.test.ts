import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../../logger/tests/capture-logger.ts';
import { BOT_TEXTS } from '../../telegram/index.ts';
import { HASH, setupNotifier, status, USER_ID } from './helpers.ts';

test('stays quiet while the torrent is still downloading', async () => {
  const { notifier, repositories, sent } = setupNotifier();
  await notifier.checkNow();
  assert.deepEqual(sent, []);
  assert.equal(repositories.history.open().length, 1);
});

test('announces a finished download as a reply and stops watching it', async () => {
  const { notifier, repositories, client, sent } = setupNotifier();
  client.statuses = [status({ progress: 1, state: 'seeding' })];
  await notifier.checkNow();
  await notifier.checkNow();

  assert.deepEqual(sent, [
    {
      chatId: USER_ID,
      text: BOT_TEXTS.downloaded('Some Movie', '🎬 Movies'),
      options: { replyTo: 11 },
    },
  ]);
  assert.deepEqual(repositories.history.open(), []);
});

test('reports an error once, a different error again, and still the finish later', async () => {
  const { notifier, repositories, client, sent } = setupNotifier();
  client.statuses = [status({ state: 'error', errorMessage: 'No space left on device' })];
  await notifier.checkNow();
  await notifier.checkNow();
  client.statuses = [status({ state: 'error', errorMessage: 'Permission denied' })];
  await notifier.checkNow();
  client.statuses = [status({ progress: 1, state: 'seeding' })];
  await notifier.checkNow();

  assert.deepEqual(
    sent.map((message) => message.text),
    [
      BOT_TEXTS.torrentFailed('Some Movie', 'No space left on device'),
      BOT_TEXTS.torrentFailed('Some Movie', 'Permission denied'),
      BOT_TEXTS.downloaded('Some Movie', '🎬 Movies'),
    ],
  );
  assert.deepEqual(repositories.history.open(), []);
});

test('reports the same error again if it comes back after being fixed', async () => {
  const { notifier, client, sent } = setupNotifier();
  const failing = status({ state: 'error', errorMessage: 'No space left on device' });
  client.statuses = [failing];
  await notifier.checkNow();
  client.statuses = [status()];
  await notifier.checkNow();
  client.statuses = [failing];
  await notifier.checkNow();
  assert.equal(sent.length, 2);
});

test('says so when the torrent was removed from the client before finishing', async () => {
  const { notifier, repositories, client, sent } = setupNotifier();
  client.statuses = [];
  await notifier.checkNow();
  assert.deepEqual(
    sent.map((message) => message.text),
    [BOT_TEXTS.torrentRemoved('Some Movie')],
  );
  assert.deepEqual(repositories.history.open(), []);
});

test('tells nothing to a user who lost access, but stops watching the torrent', async () => {
  const { notifier, repositories, client, sent } = setupNotifier();
  repositories.telegramUsers.remove(USER_ID);
  client.statuses = [status({ progress: 1 })];
  await notifier.checkNow();
  assert.deepEqual(sent, []);
  assert.deepEqual(repositories.history.open(), []);
});

test('retries a message Telegram did not take, but gives up on a user who blocked the bot', async () => {
  const unreachable = setupNotifier({ sendResult: { ok: false, reason: 'unreachable' } });
  unreachable.client.statuses = [status({ progress: 1 })];
  await unreachable.notifier.checkNow();
  assert.equal(unreachable.repositories.history.open().length, 1);

  const blocked = setupNotifier({ sendResult: { ok: false, reason: 'not-started' } });
  blocked.client.statuses = [status({ progress: 1 })];
  await blocked.notifier.checkNow();
  assert.deepEqual(blocked.repositories.history.open(), []);
});

test('does not ask the client anything without a bot, a client or watched torrents', async () => {
  const unconfigured = setupNotifier({ configured: false });
  await unconfigured.notifier.checkNow();
  assert.equal(unconfigured.client.requests, 0);

  const nothingOpen = setupNotifier();
  nothingOpen.repositories.history.close(HASH);
  await nothingOpen.notifier.checkNow();
  assert.equal(nothingOpen.client.requests, 0);
});

test('warns once while the client is unreachable and once when it is back', async () => {
  const { notifier, client, logs } = setupNotifier();
  client.fails = true;
  await notifier.checkNow();
  await notifier.checkNow();
  client.fails = false;
  await notifier.checkNow();
  assert.deepEqual(
    logs.filter((entry) => entry.level >= LEVELS.info).map((entry) => entry.msg),
    [
      'Torrent client is unreachable: notifications wait until it is back',
      'Torrent client is reachable again: notifications resumed',
    ],
  );
});

test('never runs two rounds at once', async () => {
  const { notifier, client } = setupNotifier();
  let release = () => {};
  client.slow = new Promise<void>((resolve) => {
    release = resolve;
  });
  const first = notifier.checkNow();
  const second = notifier.checkNow();
  release();
  await Promise.all([first, second]);
  assert.equal(client.requests, 1);
});
