import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setupSettings } from './helpers.ts';

const TORRENT_CLIENT = {
  type: 'transmission' as const,
  url: 'http://transmission:9091/transmission/rpc',
  username: 'admin',
  password: 'secret',
};

test('starts empty', () => {
  assert.deepEqual(setupSettings().settings.get(), {});
});

test('stores, reads back and clears settings', () => {
  const { settings } = setupSettings();
  settings.set('telegramBotToken', '123:abc');
  settings.set('torrentClient', TORRENT_CLIENT);
  assert.deepEqual(settings.get(), { telegramBotToken: '123:abc', torrentClient: TORRENT_CLIENT });

  settings.set('telegramBotToken', '456:def');
  assert.equal(settings.get().telegramBotToken, '456:def');

  settings.clear('telegramBotToken');
  assert.deepEqual(settings.get(), { torrentClient: TORRENT_CLIENT });
});

test('refuses to store an invalid value', () => {
  const { settings } = setupSettings();
  assert.throws(() => settings.set('torrentClient', { ...TORRENT_CLIENT, url: 'not a url' }));
  assert.deepEqual(settings.get(), {});
});

test('ignores invalid stored values instead of failing', () => {
  const { database, settings } = setupSettings();
  settings.set('telegramBotToken', '123:abc');
  database
    .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
    .run('torrentClient', '{"type":"rtorrent"}');
  database.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('obsoleteKey', '"x"');
  assert.deepEqual(settings.get(), { telegramBotToken: '123:abc' });
});
