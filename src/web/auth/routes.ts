import { Hono } from 'hono';
import type { AppEnv, WebAuthDependencies } from '../types.ts';
import {
  clearSessionCookie,
  readSessionCookie,
  safeNext,
  setSessionCookie,
} from './helpers/index.ts';
import { LoginFormSchema } from './schema.ts';
import { loginPage } from './views.ts';

export const createAuthRoutes = ({ authService, cookieSecure }: WebAuthDependencies) =>
  new Hono<AppEnv>()
    .get('/login', (c) => {
      const next = safeNext(c.req.query('next'));
      if (!authService) return c.redirect(next, 303);
      const token = readSessionCookie(c, cookieSecure);
      if (token && authService.authenticate(token)) return c.redirect(next, 303);
      return c.html(loginPage({ next }));
    })

    .post('/login', async (c) => {
      if (!authService) return c.redirect('/', 303);
      const form = LoginFormSchema.safeParse(await c.req.parseBody());
      if (!form.success) {
        return c.html(loginPage({ next: '/', error: 'Enter your username and password' }), 400);
      }

      const next = safeNext(form.data.next);
      const result = await authService.login(form.data.username, form.data.password);
      if (!result.ok) {
        return result.reason === 'throttled'
          ? c.html(
              loginPage({
                next,
                error: `Too many attempts. Try again in ${result.retryAfterSeconds} s.`,
              }),
              429,
            )
          : c.html(loginPage({ next, error: 'Invalid username or password' }), 401);
      }

      setSessionCookie(c, result.token, result.expiresAt, cookieSecure);
      return c.redirect(next, 303);
    })

    .post('/logout', (c) => {
      if (!authService) return c.redirect('/', 303);
      const token = readSessionCookie(c, cookieSecure);
      if (token) authService.logout(token);
      clearSessionCookie(c, cookieSecure);
      return c.redirect('/login', 303);
    });
