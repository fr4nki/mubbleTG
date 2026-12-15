import assert from 'node:assert/strict';
import { test } from 'node:test';
import { destinationTitle } from '../helpers.ts';
import { createTestDestinations, labelsOf, setupDestinations } from './helpers.ts';

test('adds configured paths in order, labelled with the folder name', () => {
  const { destinations } = setupDestinations();
  assert.deepEqual(
    destinations.list().map(({ label, path }) => ({ label, path })),
    [
      { label: 'movies', path: '/data/movies' },
      { label: 'shows', path: '/data/shows' },
      { label: 'music', path: '/data/music' },
    ],
  );
});

test('keeps labels and order on sync, appends new paths and drops missing ones', () => {
  const { destinations, movies, shows, music } = setupDestinations();
  destinations.update(music.id, { label: 'Music', icon: undefined });
  destinations.reorder([music.id, movies.id, shows.id]);

  const result = destinations.sync(['/data/movies', '/data/music', '/data/books']);

  assert.deepEqual(result, { added: ['/data/books'], removed: ['/data/shows'] });
  assert.deepEqual(labelsOf(destinations.list()), ['Music', 'movies', 'books']);
  assert.equal(destinations.get(shows.id), undefined);
  assert.deepEqual(destinations.sync(['/data/movies', '/data/music', '/data/books']), {
    added: [],
    removed: [],
  });
});

test('cuts a long folder name down to a label that fits a Telegram button', () => {
  const destinations = createTestDestinations();
  destinations.sync([`/data/${'x'.repeat(40)}`, '/']);
  assert.deepEqual(labelsOf(destinations.list()), ['x'.repeat(32), '/']);
});

test('reorders destinations from a full list of ids', () => {
  const { destinations, movies, shows, music } = setupDestinations();
  destinations.reorder([music.id, movies.id, shows.id]);
  assert.deepEqual(labelsOf(destinations.list()), ['music', 'movies', 'shows']);
});

test('rejects a reorder that is not a permutation and keeps the old order', () => {
  const { destinations, movies, shows, music } = setupDestinations();
  for (const ids of [
    [movies.id, shows.id],
    [movies.id, shows.id, music.id, 999],
    [movies.id, movies.id, shows.id],
  ]) {
    assert.throws(() => destinations.reorder(ids), /exactly once/);
  }
  assert.deepEqual(labelsOf(destinations.list()), ['movies', 'shows', 'music']);
});

test('changes the label and icon of a destination without touching its path', () => {
  const { destinations, shows } = setupDestinations();
  assert.deepEqual(destinations.update(shows.id, { label: 'TV', icon: '📺' }), {
    id: shows.id,
    label: 'TV',
    icon: '📺',
    path: '/data/shows',
  });
  assert.equal(destinations.update(shows.id, { label: 'TV', icon: undefined })?.icon, undefined);
  assert.equal(destinations.update(999, { label: 'X', icon: undefined }), undefined);
});

test('puts the icon before the label in the title', () => {
  assert.equal(destinationTitle({ label: 'Movies', icon: '🎬' }), '🎬 Movies');
  assert.equal(destinationTitle({ label: 'Movies', icon: undefined }), 'Movies');
});
