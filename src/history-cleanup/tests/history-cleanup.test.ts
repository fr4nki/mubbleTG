import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hours, START, setupCleanup } from './helpers.ts';

test('does nothing while it is off, which it is by default', () => {
  const { cleanup, repositories } = setupCleanup();
  assert.equal(cleanup.checkNow(), undefined);
  assert.equal(repositories.history.count(), 10);
  assert.deepEqual(cleanup.state(), {
    settings: { enabled: false, interval: 'week', keep: 1000 },
    lastRunAt: undefined,
    total: 10,
    prunable: 0,
  });
});

test('cleans at once when turned on, keeping the newest entries', () => {
  const { cleanup, repositories, logs } = setupCleanup({ closed: 8, open: 2 });
  assert.equal(cleanup.configure({ enabled: true, interval: 'week', keep: 3 }), 7);

  // The two still downloading are among the 3 newest, so they count towards them.
  assert.equal(repositories.history.count(), 3);
  assert.equal(repositories.settings.get().historyCleanupLastRunAt, START.toISOString());
  assert.equal(logs.at(-1)?.msg, 'History cleaned up');
  assert.equal(logs.at(-1)?.removed, 7);
});

test('cleans again only once the interval is up, give or take the daily check', () => {
  const { cleanup, repositories, later } = setupCleanup();
  cleanup.configure({ enabled: true, interval: 'day', keep: 5 });
  repositories.history.record({
    hash: 'f'.repeat(40),
    name: 'New',
    destinationId: undefined,
    downloadDir: '/data',
    telegramId: 42,
    chatId: 42,
    messageId: undefined,
  });
  repositories.history.close('f'.repeat(40), 'removed');

  later(hours(12));
  assert.equal(cleanup.checkNow(), undefined);
  // The daily check may fire a moment before the day is up.
  later(hours(11.5));
  assert.equal(cleanup.checkNow(), 1);
  assert.equal(repositories.history.count(), 5);
});

test('takes a new interval into account as soon as it is saved', () => {
  const { cleanup, later } = setupCleanup();
  cleanup.configure({ enabled: true, interval: 'month', keep: 5 });
  later(hours(24 * 3));
  assert.equal(cleanup.configure({ enabled: true, interval: 'week', keep: 2 }), undefined);
  assert.equal(cleanup.configure({ enabled: true, interval: 'day', keep: 2 }), 3);
});

test('turned off, it keeps the settings and cleans no more', () => {
  const { cleanup, repositories, later } = setupCleanup();
  cleanup.configure({ enabled: true, interval: 'day', keep: 8 });
  assert.equal(cleanup.configure({ enabled: false, interval: 'day', keep: 2 }), undefined);
  later(hours(24 * 30));
  assert.equal(cleanup.checkNow(), undefined);
  assert.equal(repositories.history.count(), 8);
  assert.deepEqual(cleanup.state().settings, { enabled: false, interval: 'day', keep: 2 });
  assert.equal(cleanup.state().prunable, 6);
});

test('cleans on demand by the saved number even while off, and that counts as the last cleanup', () => {
  const { cleanup, repositories, later } = setupCleanup();
  cleanup.configure({ enabled: false, interval: 'week', keep: 4 });
  later(hours(1));
  assert.equal(cleanup.cleanNow(), 6);
  assert.equal(repositories.history.count(), 4);
  assert.equal(cleanup.state().lastRunAt, new Date(START.getTime() + hours(1)).toISOString());
  assert.equal(cleanup.cleanNow(), 0);
});

test('checks once at start, so a restart does not postpone a cleanup that is due', () => {
  const { cleanup, repositories } = setupCleanup();
  repositories.settings.set('historyCleanup', { enabled: true, interval: 'week', keep: 1 });
  repositories.settings.set('historyCleanupLastRunAt', '2026-12-01T10:00:00.000Z');
  cleanup.start();
  cleanup.start();
  cleanup.stop();
  assert.equal(repositories.history.count(), 1);
});
