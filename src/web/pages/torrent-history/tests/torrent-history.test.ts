import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashOf, page, post, rowCount, setupTorrentHistoryApp, status } from './helpers.ts';

test('is the home page, first in the menu, and says when there is nothing yet', async () => {
  const { app } = setupTorrentHistoryApp();
  assert.equal((await app.request('/')).headers.get('location'), '/torrent-history');
  const html = await page(app);
  assert.match(
    html,
    /<ul>\s*<li><a href="\/torrent-history" aria-current="page">Torrent history<\/a><\/li>/,
  );
  assert.match(html, /<title>Torrent history · mubbleTG<\/title>[\s\S]*<h1>Torrent history<\/h1>/);
  assert.match(html, /Nothing yet: torrents added through the bot show up here/);
  assert.match(html, /<script src="\/static\/local-time.js" defer><\/script>/);
  assert.match(html, /<strong>Auto cleanup<\/strong>: off/);
});

test('shows each torrent with its folder, user and outcome, newest first', async () => {
  const { app, repositories, database, add } = setupTorrentHistoryApp();
  repositories.telegramUsers.save({ telegramId: 42, name: 'Anton' });
  add(1, { closed: 'downloaded' });
  add(2, { closed: 'removed' });
  add(3);
  database
    .prepare('UPDATE history SET added_at = ?, closed_at = ? WHERE hash = ?')
    .run('2026-12-16T08:00:00.000Z', '2026-12-16T10:10:00.000Z', hashOf(1));

  const html = await page(app);
  const names = [...html.matchAll(/<td class="history-name">(.+?)<\/td>/g)].map((m) => m[1]);
  assert.deepEqual(names, ['Torrent 3', 'Torrent 2', 'Torrent 1']);
  assert.match(html, /<time datetime="2026-12-16T08:00:00.000Z">2026-12-16 08:00 UTC<\/time>/);
  assert.match(html, /<span title="\/data\/Movies">Movies<\/span>/);
  assert.match(html, /<td class="nowrap">Anton<\/td>/);
  assert.match(html, /🎉 Downloaded in 2 h 10 min/);
  assert.match(html, /🗑 Removed/);
  // Only the open one waits for the client.
  const id = repositories.history.list({ limit: 1 })[0]?.id;
  assert.match(
    html,
    new RegExp(`<span id="history-status-${id}" aria-busy="true">⏳ Downloading</span>`),
  );
  assert.match(
    html,
    new RegExp(`<tr hidden hx-get="/torrent-history/progress\\?ids=${id}" hx-trigger="load"`),
  );
});

test('falls back to the path and the Telegram ID once the folder or the user is gone', async () => {
  const { app, repositories, add } = setupTorrentHistoryApp();
  add(1, { closed: 'downloaded' });
  repositories.destinations.sync([]);
  const html = await page(app);
  assert.match(html, /<td class="nowrap"><code>\/data\/Movies<\/code><\/td>/);
  assert.match(html, /<td class="nowrap"><code>42<\/code><\/td>/);
  assert.doesNotMatch(html, /hx-get="\/torrent-history\/progress/);
});

test('shows 100 entries and loads the rest with "Show more"', async () => {
  const { app, repositories, add } = setupTorrentHistoryApp();
  for (let index = 1; index <= 101; index += 1) add(index, { closed: 'downloaded' });

  const html = await page(app);
  assert.equal(rowCount(html), 100);
  const before = repositories.history.list({ limit: 100 }).at(-1)?.id;
  assert.match(html, new RegExp(`hx-get="/torrent-history/more\\?before=${before}"`));

  const more = await page(app, `/torrent-history/more?before=${before}`);
  assert.equal(rowCount(more), 1);
  assert.match(more, /Torrent 1</);
  assert.doesNotMatch(more, /history-more/);
  assert.equal((await app.request('/torrent-history/more?before=x')).status, 400);
});

test('asks the client once about the open torrents and swaps in their progress', async () => {
  const { app, repositories, torrents, add } = setupTorrentHistoryApp();
  add(1);
  add(2);
  add(3);
  torrents.statuses = [
    status(1),
    status(2, { state: 'error', errorMessage: 'No space left on device' }),
  ];
  const ids = repositories.history.list({ limit: 3 }).map((entry) => entry.id);
  const [third, second, first] = ids;

  const html = await page(app, `/torrent-history/progress?ids=${ids.join(',')}`);
  assert.deepEqual(torrents.requests, [[hashOf(3), hashOf(2), hashOf(1)]]);
  assert.match(
    html,
    new RegExp(
      `<span id="history-status-${first}" hx-swap-oob="true">⏳ 42% · 3 MB/s · ~12 min</span>`,
    ),
  );
  assert.match(
    html,
    new RegExp(
      `id="history-status-${second}" hx-swap-oob="true">⚠️ Error · 42%<br><small>No space left on device</small>`,
    ),
  );
  // Not in the client any more: the notifier will close it within a minute.
  assert.match(
    html,
    new RegExp(`id="history-status-${third}" hx-swap-oob="true">⏳ Downloading</span>`),
  );
});

test('keeps what the database knows when the client is down or not set up', async () => {
  const down = setupTorrentHistoryApp();
  down.add(1);
  down.repositories.history.setReportedError(hashOf(1), 'Permission denied');
  down.torrents.statuses = null;
  const id = down.repositories.history.list({ limit: 1 })[0]?.id;
  const response = await down.app.request(`/torrent-history/progress?ids=${id}`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /⚠️ Error<br><small>Permission denied<\/small>/);

  const noClient = setupTorrentHistoryApp({ client: false });
  noClient.add(1);
  await page(noClient.app, `/torrent-history/progress?ids=${id}`);
  assert.deepEqual(noClient.torrents.requests, []);
});

test('shows the outcome of a torrent that finished after the page was opened', async () => {
  const { app, repositories, torrents, add } = setupTorrentHistoryApp();
  add(1);
  const id = repositories.history.list({ limit: 1 })[0]?.id;
  repositories.history.close(hashOf(1), 'downloaded');
  const html = await page(app, `/torrent-history/progress?ids=${id}`);
  assert.match(html, /🎉 Downloaded in/);
  assert.deepEqual(torrents.requests, []);
  assert.equal((await app.request('/torrent-history/progress?ids=1,,2')).status, 400);
});

test('saves the auto cleanup, cleaning at once when it is turned on', async () => {
  const { app, repositories, add } = setupTorrentHistoryApp();
  for (let index = 1; index <= 5; index += 1) add(index, { closed: 'downloaded' });

  const saved = await post(app, '/torrent-history/cleanup', {
    enabled: 'on',
    interval: 'day',
    keep: '2',
  });
  assert.equal(saved.status, 303);
  const location = saved.headers.get('location') ?? '';
  assert.equal(location, '/torrent-history?notice=cleanup-saved&removed=3');
  assert.equal(repositories.history.count(), 2);

  const html = await page(app, location);
  assert.match(html, /Auto cleanup saved and removed 3 entries/);
  assert.match(html, /<strong>Auto cleanup<\/strong>: every day, keeps the newest 2/);
  assert.match(html, /<input type="checkbox" role="switch" name="enabled" checked>/);
  assert.match(html, /<option value="day" selected>Every day<\/option>/);
  assert.match(html, /2 entries in total/);

  const off = await post(app, '/torrent-history/cleanup', { interval: 'week', keep: '1' });
  assert.equal(off.headers.get('location'), '/torrent-history?notice=cleanup-saved');
  assert.deepEqual(repositories.settings.get().historyCleanup, {
    enabled: false,
    interval: 'week',
    keep: 1,
  });
  assert.equal(repositories.history.count(), 2);

  const nothing = await post(app, '/torrent-history/cleanup', {
    enabled: 'on',
    interval: 'day',
    keep: '5',
  });
  assert.match(
    await page(app, nothing.headers.get('location') ?? ''),
    /Auto cleanup saved: nothing old enough to remove yet/,
  );
});

test('shows a wrong number in the open form and saves nothing', async () => {
  const { app, repositories } = setupTorrentHistoryApp();
  const response = await post(app, '/torrent-history/cleanup', {
    enabled: 'on',
    interval: 'day',
    keep: '0',
  });
  assert.equal(response.status, 422);
  const html = await response.text();
  assert.match(html, /<details class="add-form" open>/);
  assert.match(html, /Keep at least 1 entry/);
  assert.match(html, /name="keep" [^>]*value="0"/);
  assert.equal(repositories.settings.get().historyCleanup, undefined);

  const unknown = await post(app, '/torrent-history/cleanup', { interval: 'hourly', keep: '5' });
  assert.match(await unknown.text(), /Choose how often to clean up/);
});

test('cleans up now after a confirmation that says how much goes', async () => {
  const { app, repositories, add } = setupTorrentHistoryApp();
  repositories.settings.set('historyCleanup', { enabled: false, interval: 'week', keep: 3 });
  add(1);
  for (let index = 2; index <= 6; index += 1) add(index, { closed: 'downloaded' });

  const html = await page(app);
  assert.match(html, /Remove 2 entries\?/);
  assert.match(html, /The newest 3 stay, and so do torrents still downloading/);
  assert.match(html, /command="show-modal"\s*>Clean up now<\/button>/);

  const cleaned = await post(app, '/torrent-history/cleanup-now');
  assert.equal(cleaned.headers.get('location'), '/torrent-history?notice=cleaned&removed=2');
  assert.match(await page(app, '/torrent-history?notice=cleaned&removed=2'), /Removed 2 entries/);
  // The open one and the newest 3 are left, and the button has nothing more to do.
  assert.equal(repositories.history.count(), 4);
  assert.match(await page(app), /command="show-modal"\s*disabled>Clean up now<\/button>/);
});

test('serves the script that shows times in the local time zone', async () => {
  const { app } = setupTorrentHistoryApp();
  const response = await app.request('/static/local-time.js');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /text\/javascript/);
});
