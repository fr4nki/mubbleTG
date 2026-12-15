import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRepositories } from '../../database/index.ts';
import { createTestDatabase } from '../../database/tests/test-database.ts';
import { createLogger } from '../../logger/index.ts';
import { createAdminsService } from '../admins.ts';
import { createAuthService } from '../auth.ts';
import { hashPassword } from '../password/index.ts';

const setup = async () => {
  const logger = createLogger('silent');
  const repositories = createRepositories(createTestDatabase(), logger);
  repositories.admins.syncEnvAdmin('anton', await hashPassword('main-secret'));
  const deps = { admins: repositories.admins, sessions: repositories.sessions };
  return { admins: createAdminsService(deps), auth: createAuthService({ ...deps, logger }) };
};

test('creates admins with a hashed password and refuses duplicates', async () => {
  const { admins, auth } = await setup();
  assert.deepEqual(await admins.create('bob', 'bob-secret'), { ok: true });
  assert.deepEqual(await admins.create('bob', 'other'), { ok: false, reason: 'exists' });
  assert.equal((await auth.login('bob', 'bob-secret')).ok, true);
  assert.deepEqual(
    admins.list().map(({ username, isMain }) => ({ username, isMain })),
    [
      { username: 'anton', isMain: true },
      { username: 'bob', isMain: false },
    ],
  );
});

test('changing a password revokes sessions except the current one', async () => {
  const { admins, auth } = await setup();
  await admins.create('bob', 'bob-secret');
  const first = await auth.login('bob', 'bob-secret');
  const second = await auth.login('bob', 'bob-secret');
  assert.ok(first.ok && second.ok);

  assert.deepEqual(await admins.changePassword('bob', 'new-secret', second.token), { ok: true });
  assert.equal(auth.authenticate(first.token), undefined);
  assert.equal(auth.authenticate(second.token), 'bob');
  assert.equal((await auth.login('bob', 'new-secret')).ok, true);
});

test('the main admin can be neither deleted nor given a new password here', async () => {
  const { admins } = await setup();
  assert.deepEqual(await admins.changePassword('anton', 'x'.repeat(8)), {
    ok: false,
    reason: 'main-admin',
  });
  assert.deepEqual(admins.remove('anton', 'bob'), { ok: false, reason: 'main-admin' });
});

test('an admin cannot delete themselves but can delete others', async () => {
  const { admins } = await setup();
  await admins.create('bob', 'bob-secret');
  await admins.create('eve', 'eve-secret');
  assert.deepEqual(admins.remove('bob', 'bob'), { ok: false, reason: 'self' });
  assert.deepEqual(admins.remove('eve', 'bob'), { ok: true });
  assert.deepEqual(admins.remove('eve', 'bob'), { ok: false, reason: 'not-found' });
});
