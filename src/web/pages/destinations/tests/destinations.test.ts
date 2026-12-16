import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TorrentClientError } from '../../../../torrent-client/index.ts';
import { DESTINATION_ICONS } from '../constants.ts';
import { CLIENT, get, PATHS, post, setupDestinationsApp } from './helpers.ts';

test('lists the configured folders in order, with a live status and no way to edit paths', async () => {
  const { app, idOf } = setupDestinationsApp();
  const html = await get(app, '/destinations');

  assert.match(
    html,
    /<code>\/media\/movies<\/code>[\s\S]*<code>\/media\/tv<\/code>[\s\S]*<code>\/media\/music<\/code>/,
  );
  for (const path of PATHS) {
    assert.match(html, new RegExp(`hx-get="/destinations/${idOf(path)}/status" hx-trigger="load"`));
  }
  assert.match(html, /<code>DESTINATIONS<\/code> environment variable/);
  assert.doesNotMatch(html, /name="path"/);
  assert.match(html, /href="\/destinations" aria-current="page">Destinations</);
});

test('asks the torrent client whether each folder exists', async () => {
  const notConfigured = setupDestinationsApp();
  const id = notConfigured.idOf('/media/movies');
  assert.match(
    await get(notConfigured.app, `/destinations/${id}/status`),
    /torrent client not configured/,
  );
  assert.deepEqual(notConfigured.checks, []);

  const configured = setupDestinationsApp({
    client: CLIENT,
    checkDirectory: async (_client, path) =>
      path === '/media/movies'
        ? { exists: true, freeSpace: 1.2 * 1024 ** 4 }
        : { exists: false, freeSpace: undefined },
  });
  assert.match(
    await get(configured.app, `/destinations/${configured.idOf('/media/movies')}/status`),
    /<ins>found<\/ins> · 1\.2 TB free/,
  );
  assert.match(
    await get(configured.app, `/destinations/${configured.idOf('/media/tv')}/status`),
    /not found/,
  );
  assert.deepEqual(configured.checks.at(-1), { client: CLIENT, path: '/media/tv' });

  const unreachable = setupDestinationsApp({
    client: CLIENT,
    checkDirectory: async () => {
      throw new TorrentClientError('unreachable', 'Transmission is unreachable');
    },
  });
  const response = await unreachable.app.request(
    `/destinations/${unreachable.idOf('/media/tv')}/status`,
  );
  assert.equal(response.status, 200);
  assert.match(await response.text(), /data-tooltip="Transmission is unreachable">error<\/strong>/);

  assert.match(await get(configured.app, '/destinations/999/status'), /no longer configured/);
});

test('edits the icon and label of a folder and reopens the dialog with the error', async () => {
  const { app, destinations, idOf } = setupDestinationsApp();
  const id = idOf('/media/tv');

  const page = await get(app, '/destinations');
  assert.match(
    page,
    /<button[^>]*commandfor="edit-dialog-1"\s+command="show-modal" aria-label="Edit" data-tooltip="Edit"><svg/,
  );
  const dialog = /<dialog id="edit-dialog-1">[\s\S]*?<\/dialog>/.exec(page)?.[0] ?? '';
  assert.match(dialog, /action="\/destinations\/\d+\/edit"/);
  assert.equal(dialog.match(/type="radio" name="icon"/g)?.length, DESTINATION_ICONS.length + 1);
  assert.match(dialog, /value="" checked>/);
  assert.match(dialog, /name="label"[^>]*value="tv"/);

  const saved = await post(app, `/destinations/${id}/edit`, { icon: '📺', label: ' TV shows ' });
  assert.equal(saved.status, 303);
  assert.deepEqual(destinations.get(id), { id, label: 'TV shows', icon: '📺', path: '/media/tv' });
  const after = await get(app, saved.headers.get('location') ?? '');
  assert.match(after, /Folder saved: 📺 TV shows/);
  assert.match(after, /<td>📺 TV shows<\/td>/);
  assert.match(after, /value="📺" checked>/);

  await post(app, `/destinations/${id}/edit`, { icon: '', label: 'TV shows' });
  assert.equal(destinations.get(id)?.icon, undefined);

  for (const [fields, error] of [
    [{ icon: '', label: '  ' }, /Enter a label/],
    [{ icon: '', label: 'x'.repeat(33) }, /up to 32 characters/],
    [{ icon: '🦄', label: 'TV' }, /Pick an icon from the list/],
  ] as const) {
    const response = await post(app, `/destinations/${id}/edit`, fields);
    assert.equal(response.status, 422);
    assert.match(
      await response.text(),
      new RegExp(`<dialog id="edit-dialog-1" open>[\\s\\S]*?${error.source}`),
    );
  }
  assert.equal(destinations.get(id)?.path, '/media/tv');
  assert.equal((await post(app, '/destinations/999/edit', { label: 'X' })).status, 404);
});

test('moves a folder up and down, and keeps the order at either end', async () => {
  const { app, destinations, idOf } = setupDestinationsApp();
  const paths = () => destinations.list().map((destination) => destination.path);

  const html = await get(app, '/destinations');
  assert.match(html, /value="up"[^>]*aria-label="Move up" disabled/);
  assert.match(html, /aria-label="Move down" disabled>[\s\S]*<\/tbody>/);

  const moved = await post(app, `/destinations/${idOf('/media/music')}/move`, { direction: 'up' });
  assert.equal(moved.headers.get('location'), '/destinations');
  assert.deepEqual(paths(), ['/media/movies', '/media/music', '/media/tv']);

  await post(app, `/destinations/${idOf('/media/movies')}/move`, { direction: 'down' });
  assert.deepEqual(paths(), ['/media/music', '/media/movies', '/media/tv']);

  await post(app, `/destinations/${idOf('/media/music')}/move`, { direction: 'up' });
  await post(app, `/destinations/${idOf('/media/tv')}/move`, { direction: 'down' });
  assert.deepEqual(paths(), ['/media/music', '/media/movies', '/media/tv']);

  assert.equal(
    (await post(app, `/destinations/${idOf('/media/tv')}/move`, { direction: 'left' })).status,
    400,
  );
  assert.equal((await post(app, '/destinations/999/move', { direction: 'up' })).status, 404);
});
