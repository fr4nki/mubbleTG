import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getBotInfo, sendMessage } from '../telegram.ts';
import { startFakeTelegram } from './fake-telegram.ts';

const TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const OTHER_TOKEN = '987654321:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';

test('returns the bot username for a valid token', async (t) => {
  const telegram = await startFakeTelegram(TOKEN);
  t.after(telegram.close);
  assert.deepEqual(await getBotInfo(TOKEN, { apiRoot: telegram.apiRoot }), {
    ok: true,
    username: 'mubble_bot',
  });
});

test('reports a token Telegram rejects as invalid', async (t) => {
  const telegram = await startFakeTelegram(TOKEN);
  t.after(telegram.close);
  assert.deepEqual(await getBotInfo(OTHER_TOKEN, { apiRoot: telegram.apiRoot }), {
    ok: false,
    reason: 'invalid',
  });
});

test('reports a network failure as unreachable, not as a bad token', async () => {
  const telegram = await startFakeTelegram(TOKEN);
  await telegram.close();
  assert.deepEqual(await getBotInfo(TOKEN, { apiRoot: telegram.apiRoot }), {
    ok: false,
    reason: 'unreachable',
  });
});

test('sends a message to a user who started the bot', async (t) => {
  const telegram = await startFakeTelegram(TOKEN, { startedChatIds: [42] });
  t.after(telegram.close);
  assert.deepEqual(await sendMessage(TOKEN, 42, 'Hello', { apiRoot: telegram.apiRoot }), {
    ok: true,
  });
  assert.deepEqual(telegram.sentMessages, [{ chatId: 42, text: 'Hello' }]);
});

test('reports users the bot cannot write to as not started', async (t) => {
  const telegram = await startFakeTelegram(TOKEN, { blockedChatIds: [13] });
  t.after(telegram.close);
  for (const chatId of [7, 13]) {
    assert.deepEqual(await sendMessage(TOKEN, chatId, 'Hello', { apiRoot: telegram.apiRoot }), {
      ok: false,
      reason: 'not-started',
    });
  }
  assert.deepEqual(telegram.sentMessages, []);
});

test('tells a rejected token apart from Telegram being unreachable', async () => {
  const telegram = await startFakeTelegram(TOKEN, { startedChatIds: [42] });
  assert.deepEqual(await sendMessage(OTHER_TOKEN, 42, 'Hello', { apiRoot: telegram.apiRoot }), {
    ok: false,
    reason: 'invalid-token',
  });
  await telegram.close();
  assert.deepEqual(await sendMessage(TOKEN, 42, 'Hello', { apiRoot: telegram.apiRoot }), {
    ok: false,
    reason: 'unreachable',
  });
});
