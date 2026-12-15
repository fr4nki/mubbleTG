import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTorrentClient } from '../torrent-client.ts';

test('reuses the client, and with it the login session, while the settings stay the same', () => {
  const settings = { type: 'deluge' as const, url: 'http://deluge:8112/json', password: 'a' };
  const first = createTorrentClient(settings);
  assert.equal(createTorrentClient({ ...settings }), first);
  assert.notEqual(createTorrentClient({ ...settings, password: 'b' }), first);
});
