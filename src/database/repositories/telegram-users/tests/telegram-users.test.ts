import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase } from '../../../tests/test-database.ts';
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
