import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRepositories } from '../../database/index.ts';
import { createTestDatabase } from '../../database/tests/test-database.ts';
import { createLogger } from '../../logger/index.ts';
import { initAuth } from '../auth.ts';
import { hashPassword } from '../password/index.ts';
import { setupAuth } from './helpers.ts';

test('logs in, authenticates by token and logs out', async () => {
  const { auth } = await setupAuth();
  const result = await auth.login('anton', 'secret');
  assert.ok(result.ok);

  const days = (result.expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
  assert.ok(days > 29.9 && days <= 30);
  assert.equal(auth.authenticate(result.token), 'anton');

  auth.logout(result.token);
  assert.equal(auth.authenticate(result.token), undefined);
});

test('rejects a wrong password and an unknown username the same way', async () => {
  const { auth } = await setupAuth();
  assert.deepEqual(await auth.login('anton', 'wrong'), { ok: false, reason: 'invalid' });
  assert.deepEqual(await auth.login('ghost', 'secret'), { ok: false, reason: 'invalid' });
});

test('throttles repeated attempts for the same username', async () => {
  const { auth } = await setupAuth();
  await auth.login('anton', 'wrong');
  const second = await auth.login('anton', 'secret');
  assert.equal(second.ok, false);
  assert.equal(second.ok === false && second.reason, 'throttled');
});

test('does not accept an unknown or forged token', async () => {
  const { auth } = await setupAuth();
  assert.equal(auth.authenticate('forged-token'), undefined);
});

test('initAuth returns nothing when disabled and syncs the env admin when enabled', async () => {
  const logger = createLogger('silent');
  const repositories = createRepositories(createTestDatabase(), logger);
  const dependencies = { admins: repositories.admins, sessions: repositories.sessions, logger };

  assert.equal(initAuth({ ...dependencies, config: { enabled: false } }), undefined);
  assert.equal(repositories.admins.get('anton'), undefined);

  const auth = initAuth({
    ...dependencies,
    config: {
      enabled: true,
      adminUsername: 'anton',
      adminPasswordHash: await hashPassword('secret'),
    },
  });
  assert.ok(auth);
  assert.equal(repositories.admins.get('anton')?.isEnv, true);
  assert.equal((await auth.login('anton', 'secret')).ok, true);
});
