import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase } from '../../../tests/test-database.ts';
import { createAdminsRepository } from '../../admins/index.ts';
import { createSessionsRepository } from '../sessions.ts';

test('finds only unexpired sessions and cleans up expired ones', () => {
  const database = createTestDatabase();
  createAdminsRepository(database).syncEnvAdmin('anton', 'hash');
  const sessions = createSessionsRepository(database);
  const now = new Date('2026-06-01T12:00:00.000Z');

  sessions.create({
    tokenHash: 'live',
    username: 'anton',
    expiresAt: new Date('2026-06-30T00:00:00.000Z'),
  });
  sessions.create({
    tokenHash: 'dead',
    username: 'anton',
    expiresAt: new Date('2026-05-01T00:00:00.000Z'),
  });

  assert.deepEqual(sessions.findValid('live', now), { username: 'anton' });
  assert.equal(sessions.findValid('dead', now), undefined);
  assert.equal(sessions.removeExpired(now), 1);

  sessions.remove('live');
  assert.equal(sessions.findValid('live', now), undefined);
});

test('a session cannot reference a missing admin', () => {
  const sessions = createSessionsRepository(createTestDatabase());
  assert.throws(
    () => sessions.create({ tokenHash: 't', username: 'ghost', expiresAt: new Date() }),
    /FOREIGN KEY/,
  );
});

test('removes all sessions of a user except the given one', () => {
  const database = createTestDatabase();
  createAdminsRepository(database).syncEnvAdmin('anton', 'hash');
  const sessions = createSessionsRepository(database);
  const now = new Date('2026-06-01T00:00:00.000Z');
  const expiresAt = new Date('2026-07-01T00:00:00.000Z');
  for (const tokenHash of ['a', 'b', 'c'])
    sessions.create({ tokenHash, username: 'anton', expiresAt });

  sessions.removeForUser('anton', 'b');
  assert.deepEqual(
    ['a', 'b', 'c'].map((tokenHash) => Boolean(sessions.findValid(tokenHash, now))),
    [false, true, false],
  );

  sessions.removeForUser('anton');
  assert.equal(sessions.findValid('b', now), undefined);
});
