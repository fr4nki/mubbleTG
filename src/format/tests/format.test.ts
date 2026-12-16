import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatBytes } from '../format-bytes.ts';
import { formatDuration } from '../format-duration.ts';

test('formats sizes in binary units, with a decimal only for small numbers', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(3_250_000), '3.1 MB');
  assert.equal(formatBytes(4 * 1024 ** 3), '4 GB');
  assert.equal(formatBytes(15.4 * 1024 ** 3), '15 GB');
  assert.equal(formatBytes(1.2 * 1024 ** 4), '1.2 TB');
});

test('formats an estimate in minutes, hours or days', () => {
  assert.equal(formatDuration(30), '<1 min');
  assert.equal(formatDuration(720), '12 min');
  assert.equal(formatDuration(2 * 3600 + 5 * 60), '2 h 5 min');
  assert.equal(formatDuration(3 * 3600), '3 h');
  assert.equal(formatDuration(26 * 3600), '1 d 2 h');
});
