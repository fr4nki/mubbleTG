import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLogger } from '../../../../logger/index.ts';
import { createTestDatabase } from '../../../tests/test-database.ts';
import { createDestinationsRepository } from '../../destinations/index.ts';
import { createTelegramUsersRepository } from '../../telegram-users/index.ts';
import { createHistoryRepository } from '../history.ts';

test('records an entry and keeps it when its destination is removed', () => {
  const database = createTestDatabase();
  const destinations = createDestinationsRepository(database, createLogger('silent'));
  const history = createHistoryRepository(database);
  destinations.sync(['/data/movies']);
  const [movies] = destinations.list();
  assert.ok(movies);

  history.record({
    hash: 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a',
    name: 'Some Movie',
    destinationId: movies.id,
    downloadDir: movies.path,
    telegramId: 42,
    chatId: 42,
    messageId: 11,
  });
  destinations.sync([]);

  const row = database.prepare('SELECT destination_id, download_dir FROM history').get();
  assert.deepEqual({ ...row }, { destination_id: null, download_dir: '/data/movies' });
});

test('moves a recorded torrent to its new place', () => {
  const database = createTestDatabase();
  const destinations = createDestinationsRepository(database, createLogger('silent'));
  const history = createHistoryRepository(database);
  destinations.sync(['/data/movies', '/data/tv']);
  const [movies, tv] = destinations.list();
  assert.ok(movies && tv);

  const hash = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';
  history.record({
    hash,
    name: 'Some Show',
    destinationId: movies.id,
    downloadDir: movies.path,
    telegramId: 42,
    chatId: 42,
    messageId: 11,
  });
  history.updateLocation(hash, { destinationId: tv.id, downloadDir: tv.path });

  const row = database.prepare('SELECT destination_id, download_dir FROM history').get();
  assert.deepEqual({ ...row }, { destination_id: tv.id, download_dir: '/data/tv' });
});

const HASH = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';

const newEntry = (hash = HASH) => ({
  hash,
  name: 'Some Movie',
  destinationId: undefined,
  downloadDir: '/data/movies',
  telegramId: 42,
  chatId: 42,
  messageId: 11,
});

test('lists torrents that are still watched until they are closed', () => {
  const history = createHistoryRepository(createTestDatabase());
  history.record(newEntry());
  history.record(newEntry('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'));

  assert.deepEqual(history.open()[0], { ...newEntry(), reportedError: undefined });
  history.close(HASH, 'downloaded');
  assert.deepEqual(
    history.open().map((entry) => entry.hash),
    ['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'],
  );
});

test('remembers the last reported error of a watched torrent', () => {
  const history = createHistoryRepository(createTestDatabase());
  history.record(newEntry());
  history.setReportedError(HASH, 'No space left on device');
  assert.equal(history.open()[0]?.reportedError, 'No space left on device');
  history.setReportedError(HASH, undefined);
  assert.equal(history.open()[0]?.reportedError, undefined);
});

test('closes an entry with its outcome', () => {
  const history = createHistoryRepository(createTestDatabase());
  history.record(newEntry());
  assert.equal(history.list({ limit: 1 })[0]?.outcome, undefined);
  history.close(HASH, 'removed');
  history.close(HASH, 'downloaded');

  const [entry] = history.list({ limit: 1 });
  assert.equal(entry?.outcome, 'removed');
  assert.ok(entry?.closedAt);
});

test('renames only a torrent that is still watched', () => {
  const history = createHistoryRepository(createTestDatabase());
  history.record(newEntry());
  history.rename(HASH, 'Some.Movie.2160p.mkv');
  history.close(HASH, 'downloaded');
  history.rename(HASH, 'Something else');
  assert.equal(history.list({ limit: 1 })[0]?.name, 'Some.Movie.2160p.mkv');
});

// Ten entries: hashes 0000…, 1111…, …, 9999…; the first `closed` of them are closed.
const recordTen = (closed: number) => {
  const history = createHistoryRepository(createTestDatabase());
  for (let index = 0; index < 10; index += 1) {
    const hash = String(index).repeat(40);
    history.record(newEntry(hash));
    if (index < closed) history.close(hash, 'downloaded');
  }
  return history;
};

test('lists entries newest first, a page at a time', () => {
  const history = recordTen(0);
  const first = history.list({ limit: 4 });
  assert.deepEqual(
    first.map((entry) => entry.hash[0]),
    ['9', '8', '7', '6'],
  );
  const second = history.list({ before: first.at(-1)?.id, limit: 4 });
  assert.deepEqual(
    second.map((entry) => entry.hash[0]),
    ['5', '4', '3', '2'],
  );
  assert.equal(history.count(), 10);
  assert.deepEqual(
    history.find([first[0]?.id ?? 0, second[0]?.id ?? 0]).map((entry) => entry.hash[0]),
    ['9', '5'],
  );
});

test('shows the folder and the user as they are now, and what is left when they are gone', () => {
  const database = createTestDatabase();
  const destinations = createDestinationsRepository(database, createLogger('silent'));
  const users = createTelegramUsersRepository(database);
  const history = createHistoryRepository(database);
  destinations.sync(['/data/movies']);
  const [movies] = destinations.list();
  assert.ok(movies);
  destinations.update(movies.id, { label: 'Films', icon: '🎬' });
  users.save({ telegramId: 42, name: 'Anton' });
  history.record({ ...newEntry(), destinationId: movies.id });

  const [entry] = history.list({ limit: 1 });
  assert.deepEqual(entry?.destination, { label: 'Films', icon: '🎬' });
  assert.equal(entry?.userName, 'Anton');

  destinations.sync([]);
  users.remove(42);
  const [orphan] = history.list({ limit: 1 });
  assert.equal(orphan?.destination, undefined);
  assert.equal(orphan?.downloadDir, '/data/movies');
  assert.equal(orphan?.userName, undefined);
  assert.equal(orphan?.telegramId, 42);
});

test('prunes the oldest closed entries beyond the newest ones to keep', () => {
  // The two oldest are still downloading: they stay whatever the limit.
  const history = createHistoryRepository(createTestDatabase());
  for (let index = 0; index < 10; index += 1) {
    const hash = String(index).repeat(40);
    history.record(newEntry(hash));
    if (index >= 2) history.close(hash, 'downloaded');
  }

  assert.equal(history.countPrunable(5), 3);
  assert.equal(history.prune(5), 3);
  assert.deepEqual(
    history.list({ limit: 10 }).map((entry) => entry.hash[0]),
    ['9', '8', '7', '6', '5', '1', '0'],
  );
  assert.equal(history.countPrunable(5), 0);
  assert.equal(history.prune(5), 0);
  assert.equal(recordTen(10).prune(20), 0);
});
