import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TorrentClientError } from '../../torrent-client/index.ts';
import { setupRuntime } from './helpers.ts';

const CLIENT = { type: 'transmission' as const, url: 'http://t.test/rpc' };

// Startup checks run in the background, so each test lets them finish before reading the log.
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('warns about every destination folder the torrent client does not have', async () => {
  const { runtime, repositories, entries } = setupRuntime({
    getInfo: async () => ({ client: 'transmission', version: '4.1.5' }),
    checkDirectory: async (path: string) => ({
      exists: path === '/data/Movies',
      freeSpace: undefined,
    }),
  });
  repositories.destinations.sync(['/data/Movies', '/data/Missing']);
  repositories.settings.set('torrentClient', CLIENT);
  await runtime.start();
  await settle();

  const warnings = entries.filter(
    (entry) => entry.msg === 'Destination folder does not exist in the torrent client',
  );
  assert.deepEqual(
    warnings.map((entry) => entry.path),
    ['/data/Missing'],
  );
  assert.ok(entries.some((entry) => entry.msg === 'Torrent client is reachable'));
});

test('only warns when the torrent client is missing or unreachable', async () => {
  const unconfigured = setupRuntime();
  await unconfigured.runtime.start();
  await settle();
  assert.ok(
    unconfigured
      .messages()
      .includes('Torrent client is not configured: set it up on the Connections page'),
  );

  const unreachable = setupRuntime({
    getInfo: async () => {
      throw new TorrentClientError('unreachable', 'down');
    },
  });
  unreachable.repositories.settings.set('torrentClient', CLIENT);
  await unreachable.runtime.start();
  await settle();
  assert.ok(unreachable.messages().includes('Torrent client is not available'));
});

test('warns when Telegram rejects the token or cannot be reached', async () => {
  for (const [reason, message] of [
    ['invalid', 'Telegram rejected the bot token: set a new one on the Connections page'],
    ['unreachable', 'Telegram is unreachable: the bot will keep retrying'],
  ] as const) {
    const setup = setupRuntime({}, { telegram: { ok: false, reason } });
    setup.repositories.settings.set(
      'telegramBotToken',
      '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    );
    await setup.runtime.start();
    await settle();
    assert.ok(setup.messages().includes(message), message);
  }
});
