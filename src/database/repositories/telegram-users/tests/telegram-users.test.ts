import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase } from '../../../tests/test-database.ts';
import { MAX_WAITING_REQUESTS } from '../constants.ts';
import { createTelegramUsersRepository } from '../telegram-users.ts';

test('saves a user and allows only saved users', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  const saved = telegramUsers.save({ telegramId: 42, name: 'Anton' });

  assert.equal(saved.telegramId, 42);
  assert.equal(saved.name, 'Anton');
  assert.match(saved.createdAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(telegramUsers.isAllowed(42), true);
  assert.equal(telegramUsers.isAllowed(7), false);
});

test('saving an existing user renames it instead of failing', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  telegramUsers.save({ telegramId: 42, name: 'Anton' });
  telegramUsers.save({ telegramId: 42, name: 'Anton K' });

  assert.deepEqual(
    telegramUsers.list().map(({ telegramId, name }) => ({ telegramId, name })),
    [{ telegramId: 42, name: 'Anton K' }],
  );
});

test('keeps the largest user ID Telegram can issue intact', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  telegramUsers.save({ telegramId: 2 ** 52 - 1, name: 'Max' });
  assert.equal(telegramUsers.get(2 ** 52 - 1)?.telegramId, 2 ** 52 - 1);
});

test('removes users', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  telegramUsers.save({ telegramId: 42, name: 'Anton' });

  assert.equal(telegramUsers.remove(42), true);
  assert.equal(telegramUsers.remove(42), false);
  assert.equal(telegramUsers.get(42), undefined);
  assert.equal(telegramUsers.isAllowed(42), false);
});

const REQUEST = { telegramId: 7, name: 'Stranger', username: 'stranger' };

test('records one access request per Telegram ID, which is not allowed yet', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  assert.equal(telegramUsers.request(REQUEST), 'recorded');
  assert.equal(telegramUsers.request({ ...REQUEST, name: 'Someone else' }), 'known');

  const user = telegramUsers.get(7);
  assert.equal(user?.status, 'waiting');
  assert.equal(user?.name, 'Stranger');
  assert.equal(user?.username, 'stranger');
  assert.equal(telegramUsers.isAllowed(7), false);
  assert.equal(telegramUsers.countWaiting(), 1);
});

test('records no request from someone already allowed or blocked', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  telegramUsers.save({ telegramId: 7, name: 'Anton' });
  assert.equal(telegramUsers.request(REQUEST), 'known');
  telegramUsers.setStatus(7, 'blocked');
  assert.equal(telegramUsers.request(REQUEST), 'known');
  assert.equal(telegramUsers.get(7)?.status, 'blocked');
  assert.equal(telegramUsers.countWaiting(), 0);
});

test('allows a request under the chosen name, then blocks and allows again', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  telegramUsers.request(REQUEST);
  telegramUsers.save({ telegramId: 7, name: 'Wife' });
  assert.equal(telegramUsers.isAllowed(7), true);
  assert.equal(telegramUsers.get(7)?.username, 'stranger');

  telegramUsers.setStatus(7, 'blocked');
  assert.equal(telegramUsers.isAllowed(7), false);
  telegramUsers.rename(7, 'Not wife');
  telegramUsers.setStatus(7, 'allowed');
  assert.deepEqual(
    { ...telegramUsers.get(7), createdAt: undefined },
    {
      telegramId: 7,
      name: 'Not wife',
      username: 'stranger',
      status: 'allowed',
      createdAt: undefined,
    },
  );
});

test('stops recording requests once a thousand are waiting', () => {
  const telegramUsers = createTelegramUsersRepository(createTestDatabase());
  for (let id = 1; id <= MAX_WAITING_REQUESTS; id += 1) {
    assert.equal(
      telegramUsers.request({ telegramId: id, name: 'Spam', username: undefined }),
      'recorded',
    );
  }
  assert.equal(telegramUsers.request({ ...REQUEST, telegramId: 5000 }), 'full');
  // A decision frees a place in the queue.
  telegramUsers.setStatus(1, 'blocked');
  assert.equal(telegramUsers.request({ ...REQUEST, telegramId: 5000 }), 'recorded');
});
