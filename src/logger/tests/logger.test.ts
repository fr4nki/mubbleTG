import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCaptureLogger } from './capture-logger.ts';

const TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwxyz';

test('hides secret fields and bot tokens inside error messages', () => {
  const { logger, entries } = createCaptureLogger();
  const cause = new Error(`request to https://api.telegram.org/bot${TOKEN}/getUpdates failed`);
  logger.error({ err: new Error('Network request failed', { cause }), token: TOKEN }, 'Bot failed');

  const logged = JSON.stringify(entries);
  assert.doesNotMatch(logged, /AAAAAAAAAAAAAAAAAAAA/);
  assert.match(logged, /bot\[redacted\]\/getUpdates/);
  assert.equal(entries[0]?.token, '[redacted]');
});
