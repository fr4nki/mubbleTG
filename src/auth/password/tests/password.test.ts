import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashPassword, verifyPassword } from '../password.ts';

test('produces a PHC argon2id string with OWASP parameters and a random salt', async () => {
  const first = await hashPassword('secret');
  const second = await hashPassword('secret');
  assert.match(first, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
  assert.notEqual(first, second);
});

test('verifies only the right password', async () => {
  const hash = await hashPassword('secret');
  assert.equal(await verifyPassword('secret', hash), true);
  assert.equal(await verifyPassword('Secret', hash), false);
  assert.equal(await verifyPassword('', hash), false);
});

test('treats a malformed hash as a mismatch', async () => {
  assert.equal(await verifyPassword('secret', 'not-a-hash'), false);
  assert.equal(await verifyPassword('secret', '$argon2i$v=19$m=1,t=1,p=1$AAAA$AAAA'), false);
});
