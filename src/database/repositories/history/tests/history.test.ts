import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLogger } from '../../../../logger/index.ts';
import { createTestDatabase } from '../../../tests/test-database.ts';
import { createDestinationsRepository } from '../../destinations/index.ts';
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
  history.close(HASH);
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
