import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase } from '../../../tests/test-database.ts';
import { createSessionsRepository } from '../../sessions/index.ts';
import { createAdminsRepository } from '../admins.ts';

const FUTURE = new Date('2099-01-01T00:00:00.000Z');
const NOW = new Date('2026-01-01T00:00:00.000Z');

test('creates the env admin and keeps sessions while the hash is unchanged', () => {
  const database = createTestDatabase();
  const admins = createAdminsRepository(database);
  const sessions = createSessionsRepository(database);

  admins.syncEnvAdmin('anton', 'hash-1');
  assert.equal(admins.get('anton')?.isEnv, true);

  sessions.create({ tokenHash: 't1', username: 'anton', expiresAt: FUTURE });
  admins.syncEnvAdmin('anton', 'hash-1');
  assert.deepEqual(sessions.findValid('t1', NOW), { username: 'anton' });
});

test('a new env hash revokes the admin sessions', () => {
  const database = createTestDatabase();
  const admins = createAdminsRepository(database);
  const sessions = createSessionsRepository(database);

  admins.syncEnvAdmin('anton', 'hash-1');
  sessions.create({ tokenHash: 't1', username: 'anton', expiresAt: FUTURE });
  admins.syncEnvAdmin('anton', 'hash-2');

  assert.equal(admins.get('anton')?.passwordHash, 'hash-2');
  assert.equal(sessions.findValid('t1', NOW), undefined);
});

test('renaming the env admin removes the old one with its sessions', () => {
  const database = createTestDatabase();
  const admins = createAdminsRepository(database);
  const sessions = createSessionsRepository(database);

  admins.syncEnvAdmin('anton', 'hash-1');
  sessions.create({ tokenHash: 't1', username: 'anton', expiresAt: FUTURE });
  admins.syncEnvAdmin('admin', 'hash-1');

  assert.equal(admins.get('anton'), undefined);
  assert.equal(admins.get('admin')?.isEnv, true);
  assert.equal(sessions.findValid('t1', NOW), undefined);
});

test('lists the env admin first and never updates or removes it', () => {
  const database = createTestDatabase();
  const admins = createAdminsRepository(database);
  admins.create('bob', 'hash-bob');
  admins.syncEnvAdmin('anton', 'hash-1');

  assert.deepEqual(
    admins.list().map(({ username, isEnv }) => ({ username, isEnv })),
    [
      { username: 'anton', isEnv: true },
      { username: 'bob', isEnv: false },
    ],
  );

  assert.equal(admins.updatePassword('anton', 'hacked'), false);
  assert.equal(admins.remove('anton'), false);
  assert.equal(admins.get('anton')?.passwordHash, 'hash-1');

  assert.equal(admins.updatePassword('bob', 'hash-bob-2'), true);
  assert.equal(admins.remove('bob'), true);
  assert.equal(admins.get('bob'), undefined);
});
