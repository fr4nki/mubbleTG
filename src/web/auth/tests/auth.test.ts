import assert from 'node:assert/strict';
import { test } from 'node:test';
import { post, sessionCookie, setupApp } from './helpers.ts';

test('with auth disabled every page is open and /login goes home', async () => {
  const app = await setupApp({ enabled: false });
  assert.equal((await app.request('/connections')).status, 200);
  assert.equal((await app.request('/login')).headers.get('location'), '/');
});

test('sends anonymous page visits to /login with next, htmx requests get HX-Redirect', async () => {
  const app = await setupApp();

  const page = await app.request('/?tab=1');
  assert.equal(page.status, 303);
  assert.equal(page.headers.get('location'), '/login?next=%2F%3Ftab%3D1');

  const htmx = await app.request('/', { headers: { 'HX-Request': 'true' } });
  assert.equal(htmx.status, 401);
  assert.equal(htmx.headers.get('hx-redirect'), '/login?next=%2F');

  assert.equal((await app.request('/static/global.css')).status, 200);
  assert.equal((await app.request('/favicon.ico')).status, 200);
  assert.equal((await app.request('/manifest.webmanifest')).status, 200);
  assert.equal((await app.request('/health')).status, 200);
});

test('rejects POST requests without the public Origin', async () => {
  const app = await setupApp();
  const fields = { username: 'anton', password: 'secret' };
  assert.equal((await post(app, '/login', fields, { Origin: 'https://evil.example' })).status, 403);
  const withoutOrigin = await app.request('/login', {
    method: 'POST',
    body: new URLSearchParams(fields),
  });
  assert.equal(withoutOrigin.status, 403);
});

test('shows an error for a wrong password', async () => {
  const app = await setupApp();
  const response = await post(app, '/login', { username: 'anton', password: 'wrong' });
  assert.equal(response.status, 401);
  assert.match(await response.text(), /Invalid username or password/);
  assert.equal(response.headers.get('set-cookie'), null);
});

test('logs in, opens pages with the cookie and logs out', async () => {
  const app = await setupApp();
  const login = await post(app, '/login', {
    username: 'anton',
    password: 'secret',
    next: '/connections',
  });
  assert.equal(login.status, 303);
  assert.equal(login.headers.get('location'), '/connections');
  assert.match(
    login.headers.get('set-cookie') ?? '',
    /^mubble_session=.+; .*HttpOnly.*SameSite=Lax/,
  );

  const cookie = sessionCookie(login);
  const home = await app.request('/connections', { headers: { Cookie: cookie } });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /anton[\s\S]*Log out/);

  const logout = await post(app, '/logout', {}, { Cookie: cookie });
  assert.equal(logout.headers.get('location'), '/login');
  const after = await app.request('/connections', { headers: { Cookie: cookie } });
  assert.equal(after.headers.get('location'), '/login?next=%2Fconnections');
});

test('ignores a next that points to another site', async () => {
  const app = await setupApp();
  for (const next of ['//evil.example', '/\\evil.example', 'https://evil.example']) {
    const login = await post(app, '/login', { username: 'anton', password: 'secret', next });
    assert.equal(login.headers.get('location'), '/');
  }
});

test('uses a __Host- Secure cookie when COOKIE_SECURE is on', async () => {
  const app = await setupApp({ cookieSecure: true });
  const login = await post(app, '/login', { username: 'anton', password: 'secret' });
  assert.match(login.headers.get('set-cookie') ?? '', /^__Host-mubble_session=.+; .*Secure/);
});

test('slows down repeated failures with 429', async () => {
  const app = await setupApp();
  await post(app, '/login', { username: 'anton', password: 'wrong' });
  const second = await post(app, '/login', { username: 'anton', password: 'secret' });
  assert.equal(second.status, 429);
  assert.match(await second.text(), /Too many attempts/);
});
