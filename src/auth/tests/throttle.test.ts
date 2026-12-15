import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLoginThrottle } from '../throttle.ts';

test('doubles the delay after each failure, caps it at a minute and resets on success', () => {
  const throttle = createLoginThrottle();
  assert.equal(throttle.retryAfterMs('anton', 0), 0);

  const delays = Array.from({ length: 8 }, () => {
    throttle.recordFailure('anton', 0);
    return throttle.retryAfterMs('anton', 0);
  });
  assert.deepEqual(delays, [1_000, 2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000]);
  assert.equal(throttle.retryAfterMs('other', 0), 0);

  throttle.reset('anton');
  assert.equal(throttle.retryAfterMs('anton', 0), 0);
});
