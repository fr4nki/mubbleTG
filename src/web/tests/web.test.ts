import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { setupApp } from '../auth/tests/helpers.ts';

test('gzips text responses for browsers that accept it, and they still revalidate', async () => {
  const app = await setupApp({ enabled: false });
  const plain = await app.request('/static/global.css');
  const css = await plain.text();

  const gzipped = await app.request('/static/global.css', {
    headers: { 'Accept-Encoding': 'gzip, deflate, br' },
  });
  assert.equal(gzipped.headers.get('content-encoding'), 'gzip');
  assert.match(gzipped.headers.get('vary') ?? '', /Accept-Encoding/);
  const body = Buffer.from(await gzipped.arrayBuffer());
  assert.ok(body.length < css.length / 4);
  assert.equal(gunzipSync(body).toString('utf8'), css);

  const etag = gzipped.headers.get('etag') ?? '';
  const repeat = await app.request('/static/global.css', {
    headers: { 'Accept-Encoding': 'gzip', 'If-None-Match': etag },
  });
  assert.equal(repeat.status, 304);

  const page = await app.request('/connections', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(page.headers.get('content-encoding'), 'gzip');
});
