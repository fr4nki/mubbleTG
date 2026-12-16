import assert from 'node:assert/strict';
import { test } from 'node:test';
import { post, setupConnectionsApp } from './helpers.ts';

const QBITTORRENT = { type: 'qbittorrent', url: 'http://qbittorrent:8080/api/v2' };
const DELUGE = { type: 'deluge', url: 'http://deluge:8112/json' };

const connectionsPage = async (app: ReturnType<typeof setupConnectionsApp>['app']) =>
  (await app.request('/connections')).text();

test('the form shows the URL example, version and login fields of the saved client', async () => {
  const { app, settings } = setupConnectionsApp();
  const transmission = await connectionsPage(app);
  assert.match(transmission, /placeholder="http:\/\/transmission:9091\/transmission\/rpc"/);
  assert.match(transmission, /data-client-hint>Transmission 4\.1 or newer</);
  assert.match(transmission, /<label data-clients="qbittorrent" hidden>\s*API key/);
  assert.match(transmission, /<label data-clients="transmission qbittorrent" >\s*Username/);

  settings.set('torrentClient', { type: 'deluge', url: DELUGE.url, password: 'deluge' });
  const deluge = await connectionsPage(app);
  assert.match(deluge, /placeholder="http:\/\/deluge:8112\/json"/);
  assert.match(deluge, /data-client-hint>Deluge 2\.0 or newer</);
  assert.match(deluge, /<label data-clients="transmission qbittorrent" hidden>\s*Username/);
  assert.match(deluge, /data-placeholder="http:\/\/qbittorrent:8080\/api\/v2"/);
  assert.match(deluge, /data-hint="qBittorrent 5\.0 or newer"/);
});

test('qBittorrent: an API key replaces the login, is never rendered and is kept only for its URL', async () => {
  const { app, settings, clientChecks } = setupConnectionsApp();
  const form = { ...QBITTORRENT, username: 'admin', password: 'secret', apiKey: 'qbt_key' };
  assert.equal((await post(app, '/connections/torrent-client', form)).status, 303);
  assert.deepEqual(settings.get().torrentClient, { ...QBITTORRENT, apiKey: 'qbt_key' });

  const page = await connectionsPage(app);
  assert.ok(!page.includes('qbt_key'));
  assert.match(page, /name="apiKey"[^>]*placeholder="leave empty to keep the current one"/);

  await post(app, '/connections/torrent-client', { ...QBITTORRENT, apiKey: '' });
  assert.deepEqual(clientChecks.at(-1), { ...QBITTORRENT, apiKey: 'qbt_key' });

  const elsewhere = { ...QBITTORRENT, url: 'http://evil:8080/api/v2', apiKey: '' };
  await post(app, '/connections/torrent-client', elsewhere);
  assert.deepEqual(clientChecks.at(-1), { type: 'qbittorrent', url: elsewhere.url });

  // Typing a username switches back to the login, dropping the stored key.
  const login = { ...QBITTORRENT, username: 'admin', password: 'secret', apiKey: '' };
  await post(app, '/connections/torrent-client', login);
  assert.deepEqual(settings.get().torrentClient, {
    ...QBITTORRENT,
    username: 'admin',
    password: 'secret',
  });
});

test('Deluge: only the password is saved, and it is required', async () => {
  const { app, settings, clientChecks } = setupConnectionsApp();
  const missing = await post(app, '/connections/torrent-client', { ...DELUGE, username: 'admin' });
  assert.equal(missing.status, 422);
  assert.match(await missing.text(), /Enter the password/);
  assert.deepEqual(clientChecks, []);

  await post(app, '/connections/torrent-client', {
    ...DELUGE,
    username: 'admin',
    password: 'deluge',
  });
  assert.deepEqual(settings.get().torrentClient, { ...DELUGE, password: 'deluge' });

  await post(app, '/connections/torrent-client', { ...DELUGE, password: '' });
  assert.deepEqual(clientChecks.at(-1), { ...DELUGE, password: 'deluge' });

  const moved = await post(app, '/connections/torrent-client', {
    ...DELUGE,
    url: 'http://other:8112/json',
    password: '',
  });
  assert.equal(moved.status, 422);
});

test('a stored password is not reused for another client with the same login', async () => {
  const { app, clientChecks } = setupConnectionsApp();
  const transmission = {
    type: 'transmission',
    url: 'http://transmission:9091/transmission/rpc',
    username: 'admin',
    password: 'secret',
  };
  await post(app, '/connections/torrent-client', transmission);
  await post(app, '/connections/torrent-client', {
    ...QBITTORRENT,
    username: 'admin',
    password: '',
  });
  assert.deepEqual(clientChecks.at(-1), { ...QBITTORRENT, username: 'admin', password: undefined });
});
