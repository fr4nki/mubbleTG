import assert from 'node:assert/strict';
import { test } from 'node:test';
import { staticRoutes } from '../static.ts';

test('serves assets with an ETag and revalidates them on every load', async () => {
  const first = await staticRoutes.request('/static/app.css');
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('cache-control'), 'no-cache');
  const etag = first.headers.get('etag');
  assert.ok(etag);

  const repeat = await staticRoutes.request('/static/app.css', {
    headers: { 'If-None-Match': etag },
  });
  assert.equal(repeat.status, 304);
  assert.equal(await repeat.text(), '');
});

test('serves only allowlisted assets', async () => {
  assert.equal((await staticRoutes.request('/static/types.ts')).status, 404);
  assert.equal((await staticRoutes.request('/static/..%2Fstatic.ts')).status, 404);
});

test('serves the favicon, the web manifest and every icon it lists at the site root', async () => {
  const favicon = await staticRoutes.request('/favicon.ico');
  assert.equal(favicon.status, 200);
  assert.equal(favicon.headers.get('content-type'), 'image/x-icon');
  assert.equal((await staticRoutes.request('/apple-touch-icon.png')).status, 200);

  const manifest = await staticRoutes.request('/manifest.webmanifest');
  assert.equal(manifest.headers.get('content-type'), 'application/manifest+json');
  const { icons } = (await manifest.json()) as { icons: { src: string }[] };
  assert.ok(icons.length > 0);
  for (const icon of icons) {
    const response = await staticRoutes.request(icon.src);
    assert.equal(response.status, 200, icon.src);
    assert.equal(response.headers.get('content-type'), 'image/png', icon.src);
  }
});
