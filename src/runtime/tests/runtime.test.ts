import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setupRuntime } from './helpers.ts';

const TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const NEW_TOKEN = '987654321:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';

test('keeps the bot off without a token', async () => {
  const { runtime, bots, messages } = setupRuntime();
  await runtime.start();
  assert.deepEqual(bots, []);
  assert.ok(messages().includes('Telegram bot token is not set: the bot is off'));
});

test('starts the bot and swaps it for a new one when the token changes', async () => {
  const { runtime, repositories, bots, messages } = setupRuntime();
  repositories.settings.set('telegramBotToken', TOKEN);
  await runtime.start();
  assert.equal(bots[0]?.token, TOKEN);
  assert.equal(bots[0]?.started, 1);
  assert.ok(messages().includes('Telegram bot started'));

  repositories.settings.set('telegramBotToken', NEW_TOKEN);
  await runtime.restartBot();
  assert.equal(bots[0]?.stopped, 1);
  assert.equal(bots[1]?.token, NEW_TOKEN);

  repositories.settings.clear('telegramBotToken');
  await runtime.restartBot();
  assert.equal(bots[1]?.stopped, 1);
  assert.equal(bots.length, 2);
});

test('stops the running bot on shutdown', async () => {
  const { runtime, repositories, bots } = setupRuntime();
  repositories.settings.set('telegramBotToken', TOKEN);
  await runtime.start();
  await runtime.stop();
  assert.equal(bots[0]?.stopped, 1);
});

test('two quick restarts never leave two bots running', async () => {
  const { runtime, repositories, bots } = setupRuntime();
  repositories.settings.set('telegramBotToken', TOKEN);
  await runtime.start();
  await Promise.all([runtime.restartBot(), runtime.restartBot()]);
  assert.equal(bots.filter((bot) => bot.isRunning()).length, 1);
});

test('treats the abort of a stopped bot as normal and survives a failing stop', async () => {
  const { runtime, repositories, bots, entries } = setupRuntime({}, { stopFails: true });
  repositories.settings.set('telegramBotToken', TOKEN);
  await runtime.start();
  await runtime.stop();
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(bots[0]?.isRunning(), false);
  assert.ok(!entries.some((entry) => entry.msg === 'Telegram bot stopped with an error'));
  assert.ok(entries.some((entry) => entry.msg === 'Telegram bot did not stop cleanly'));
});

test('runs the completion notifier while the service is up', async () => {
  const { runtime, notifier } = setupRuntime();
  await runtime.start();
  assert.equal(notifier.running, true);
  await runtime.stop();
  assert.equal(notifier.running, false);
});
