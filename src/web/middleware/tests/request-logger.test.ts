import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, setupLoggedApp } from './helpers.ts';

test('logs one line per request with method, path, status, time and admin', async () => {
  const { app, entries } = setupLoggedApp();
  await app.request('/page?notice=saved', { headers: { 'X-Test-User': 'anton' } });

  assert.equal(entries.length, 1);
  const [entry] = entries;
  assert.equal(entry?.level, LEVELS.info);
  assert.equal(entry?.msg, 'HTTP request');
  assert.deepEqual(
    { method: entry?.method, path: entry?.path, status: entry?.status, user: entry?.user },
    { method: 'GET', path: '/page', status: 200, user: 'anton' },
  );
  assert.equal(typeof entry?.ms, 'number');
});

test('keeps assets and background status checks at debug level', async () => {
  const { app, entries } = setupLoggedApp();
  await app.request('/static/app.css');
  await app.request('/destinations/7/status');
  assert.deepEqual(
    entries.map((entry) => entry.level),
    [LEVELS.debug, LEVELS.debug],
  );
});

test('never logs request bodies or cookies', async () => {
  const { app, entries } = setupLoggedApp();
  await app.request('/login', {
    method: 'POST',
    body: new URLSearchParams({ username: 'anton', password: 'hunter2-secret' }),
    headers: { Cookie: 'mubble_session=session-secret' },
  });
  assert.doesNotMatch(JSON.stringify(entries), /secret/);
});

test('logs an unhandled error with its stack and hides the details from the browser', async () => {
  const { app, entries } = setupLoggedApp();
  const response = await app.request('/boom');

  assert.equal(response.status, 500);
  assert.equal(await response.text(), 'Internal Server Error');

  const [failure, request] = entries;
  assert.equal(failure?.level, LEVELS.error);
  assert.equal(failure?.msg, 'Unhandled error');
  assert.match(String((failure?.err as { stack?: string })?.stack), /Error: boom/);
  assert.equal(request?.level, LEVELS.error);
  assert.equal(request?.status, 500);
});
