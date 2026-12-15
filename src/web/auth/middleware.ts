import type { MiddlewareHandler } from 'hono';
import type { AppEnv, WebAuthDependencies } from '../types.ts';
import { readSessionCookie } from './helpers/index.ts';

const isPublicPath = (path: string) => path === '/login' || path.startsWith('/static/');

export const createAuthMiddleware =
  ({ authService, cookieSecure }: WebAuthDependencies): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    if (!authService || isPublicPath(c.req.path)) return next();

    const token = readSessionCookie(c, cookieSecure);
    const username = token ? authService.authenticate(token) : undefined;
    if (username) {
      c.set('username', username);
      return next();
    }

    const url = new URL(c.req.url);
    const loginUrl = `/login?next=${encodeURIComponent(url.pathname + url.search)}`;
    // htmx swaps the response into part of the page; HX-Redirect makes it navigate the whole page.
    if (c.req.header('HX-Request') === 'true') {
      c.header('HX-Redirect', loginUrl);
      return c.body(null, 401);
    }
    return c.req.method === 'GET' ? c.redirect(loginUrl, 303) : c.body(null, 401);
  };
