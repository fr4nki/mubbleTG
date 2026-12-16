import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TorrentClientError } from '../../../../torrent-client/index.ts';
import { post, setupConnectionsApp, VALID_TOKEN } from './helpers.ts';

const CLIENT_FORM = {
  type: 'transmission',
  url: 'http://transmission:9091/transmission/rpc',
  username: 'admin',
  password: 'secret',
};

test('the Connections page starts empty', async () => {
  const { app } = setupConnectionsApp();
  const page = await app.request('/connections');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /hx-get="\/connections\/status\/telegram" hx-trigger="load"/);
  assert.match(html, /hx-get="\/connections\/status\/torrent-client" hx-trigger="load"/);
  assert.match(html, /checking…/);
});

test('rejects a malformed token without asking Telegram', async () => {
  const { app, settings, botCalls } = setupConnectionsApp();
  const response = await post(app, '/connections/telegram', { token: 'not-a-token' });
  assert.equal(response.status, 422);
  assert.match(await response.text(), /Invalid token format/);
  assert.deepEqual(botCalls, []);
  assert.equal(settings.get().telegramBotToken, undefined);
});

test('does not save a token Telegram rejects', async () => {
  const { app, settings } = setupConnectionsApp({ botAccepts: false });
  const response = await post(app, '/connections/telegram', { token: VALID_TOKEN });
  assert.equal(response.status, 422);
  assert.match(await response.text(), /Telegram rejected the token/);
  assert.equal(settings.get().telegramBotToken, undefined);
});

test('saves a token Telegram accepts and shows only its mask', async () => {
  const { app, settings } = setupConnectionsApp();
  const response = await post(app, '/connections/telegram', { token: VALID_TOKEN });
  assert.equal(response.status, 303);
  assert.equal(settings.get().telegramBotToken, VALID_TOKEN);

  const page = await (await app.request(response.headers.get('location') ?? '')).text();
  assert.match(page, /Token saved · @mubble_bot/);
  assert.match(page, /Token: <code>123456789:…wxyz<\/code>/);
  assert.ok(!page.includes(VALID_TOKEN));

  await post(app, '/connections/telegram/delete');
  assert.equal(settings.get().telegramBotToken, undefined);
});

test('checks the torrent client before saving and never renders the password', async () => {
  const { app, settings, clientChecks } = setupConnectionsApp();
  const response = await post(app, '/connections/torrent-client', CLIENT_FORM);
  assert.equal(response.status, 303);
  assert.deepEqual(clientChecks, [CLIENT_FORM]);
  assert.deepEqual(settings.get().torrentClient, CLIENT_FORM);

  const page = await (await app.request(response.headers.get('location') ?? '')).text();
  assert.match(page, /Torrent client saved · Transmission 4\.1\.5/);
  assert.ok(!page.includes('secret'));
});

test('does not save settings the client rejects and keeps the entered values', async () => {
  const { app, settings } = setupConnectionsApp({
    checkTorrentClient: async () => {
      throw new TorrentClientError(
        'unauthorized',
        'Transmission rejected the username or password',
      );
    },
  });
  const response = await post(app, '/connections/torrent-client', CLIENT_FORM);
  assert.equal(response.status, 422);
  const page = await response.text();
  assert.match(page, /Transmission rejected the username or password/);
  assert.match(page, /value="http:\/\/transmission:9091\/transmission\/rpc"/);
  assert.equal(settings.get().torrentClient, undefined);
});

test('an empty password keeps the stored one only for the same login', async () => {
  const { app, clientChecks } = setupConnectionsApp();
  await post(app, '/connections/torrent-client', CLIENT_FORM);

  await post(app, '/connections/torrent-client', { ...CLIENT_FORM, password: '' });
  assert.equal(clientChecks.at(-1)?.password, 'secret');

  await post(app, '/connections/torrent-client', {
    ...CLIENT_FORM,
    username: 'other',
    password: '',
  });
  assert.equal(clientChecks.at(-1)?.password, undefined);
});

test('rejects an invalid URL without contacting the client', async () => {
  const { app, clientChecks } = setupConnectionsApp();
  const response = await post(app, '/connections/torrent-client', {
    ...CLIENT_FORM,
    url: 'transmission',
  });
  assert.equal(response.status, 422);
  assert.match(
    await response.text(),
    /Enter the full URL, e\.g\. http:\/\/transmission:9091\/transmission\/rpc/,
  );
  assert.deepEqual(clientChecks, []);
});

test('telegram status: not configured, connected, or what Telegram said', async () => {
  const accepting = setupConnectionsApp();
  const status = async (app: typeof accepting.app) =>
    (await app.request('/connections/status/telegram')).text();

  assert.match(await status(accepting.app), /Status: <mark>not configured<\/mark>/);
  accepting.settings.set('telegramBotToken', VALID_TOKEN);
  assert.match(await status(accepting.app), /Status: <ins>connected<\/ins> · @mubble_bot/);

  const rejecting = setupConnectionsApp({ botAccepts: false });
  rejecting.settings.set('telegramBotToken', VALID_TOKEN);
  assert.match(await status(rejecting.app), /error<\/strong> · Telegram rejected the token/);
});

test('torrent client status: not configured, connected with version, or the error', async () => {
  const client = { type: 'transmission' as const, url: CLIENT_FORM.url };
  const healthy = setupConnectionsApp();
  const status = async (app: typeof healthy.app) =>
    (await app.request('/connections/status/torrent-client')).text();

  assert.match(await status(healthy.app), /Status: <mark>not configured<\/mark>/);
  healthy.settings.set('torrentClient', client);
  assert.match(await status(healthy.app), /Status: <ins>connected<\/ins> · Transmission 4\.1\.5/);

  const down = setupConnectionsApp({
    checkTorrentClient: async () => {
      throw new TorrentClientError('unreachable', 'Transmission is unreachable at …');
    },
  });
  down.settings.set('torrentClient', client);
  assert.match(await status(down.app), /error<\/strong> · Transmission is unreachable at …/);

  const refusing = setupConnectionsApp({
    checkTorrentClient: async () => {
      throw new TorrentClientError('rejected', 'Unexpected response to app/version');
    },
  });
  refusing.settings.set('torrentClient', client);
  assert.match(
    await status(refusing.app),
    /The client rejected the request: Unexpected response to app\/version/,
  );
});

test('restarts the bot when the token is saved or deleted, not when it is rejected', async () => {
  const rejecting = setupConnectionsApp({ botAccepts: false });
  await post(rejecting.app, '/connections/telegram', { token: VALID_TOKEN });
  assert.equal(rejecting.botRestarts, 0);

  const accepting = setupConnectionsApp();
  await post(accepting.app, '/connections/telegram', { token: VALID_TOKEN });
  assert.equal(accepting.botRestarts, 1);
  await post(accepting.app, '/connections/telegram/delete');
  assert.equal(accepting.botRestarts, 2);
});

test('explains what the page is for', async () => {
  const { app } = setupConnectionsApp();
  assert.match(
    await (await app.request('/connections')).text(),
    /<h1>Connections<\/h1>\s*<p>\s*Connections to Telegram/,
  );
});

test('tucks the forms away once a connection is saved, but keeps them open on an error', async () => {
  const fresh = setupConnectionsApp();
  const empty = await (await fresh.app.request('/connections')).text();
  assert.doesNotMatch(empty, /<details/);

  const { app, settings } = setupConnectionsApp();
  settings.set('telegramBotToken', VALID_TOKEN);
  settings.set('torrentClient', {
    type: 'transmission',
    url: 'http://transmission:9091/transmission/rpc',
  });
  const saved = await (await app.request('/connections')).text();
  assert.match(
    saved,
    /<details ><summary>Change token<\/summary>\s*<form\s+method="post" action="\/connections\/telegram">/,
  );
  assert.match(
    saved,
    /<details ><summary>Change connection<\/summary><form method="post" action="\/connections\/torrent-client">/,
  );
  assert.match(saved, /Address: <code>http:\/\/transmission:9091\/transmission\/rpc<\/code>/);

  const rejected = await post(app, '/connections/telegram', { token: 'nonsense' });
  assert.match(await rejected.text(), /<details open><summary>Change token<\/summary>/);
});
