import { Hono } from 'hono';
import { readSessionCookie } from '../../auth/index.ts';
import type { AppEnv, WebAdminsPageDependencies } from '../../types.ts';
import { describeAdminFailure, noticeFromQuery } from './helpers.ts';
import { ChangePasswordFormSchema, NewAdminFormSchema } from './schema.ts';
import type { WebAdminsPageState } from './types.ts';
import { webAdminsPage } from './views.ts';

export const createWebAdminsRoutes = ({
  adminsService,
  authEnabled,
  cookieSecure,
}: WebAdminsPageDependencies) => {
  const pageState = (currentUsername: string | undefined): WebAdminsPageState => ({
    admins: adminsService.list(),
    currentUsername,
    authEnabled,
  });

  return new Hono<AppEnv>()
    .get('/web-admins', (c) =>
      c.html(
        webAdminsPage({ ...pageState(c.get('username')), notice: noticeFromQuery(c.req.query()) }),
      ),
    )

    .post('/web-admins', async (c) => {
      const body = await c.req.parseBody();
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const form = NewAdminFormSchema.safeParse(body);
      const error = form.success
        ? await adminsService
            .create(form.data.username, form.data.password)
            .then((result) => (result.ok ? undefined : describeAdminFailure(result.reason)))
        : form.error.issues[0]?.message;

      if (error) {
        return c.html(
          webAdminsPage({ ...pageState(c.get('username')), createForm: { username, error } }),
          422,
        );
      }
      const query = new URLSearchParams({ notice: 'admin-created', username });
      return c.redirect(`/web-admins?${query}`, 303);
    })

    .post('/web-admins/:username/password', async (c) => {
      const username = c.req.param('username');
      const form = ChangePasswordFormSchema.safeParse(await c.req.parseBody());
      const error = form.success
        ? await adminsService
            .changePassword(username, form.data.password, readSessionCookie(c, cookieSecure))
            .then((result) => (result.ok ? undefined : describeAdminFailure(result.reason)))
        : form.error.issues[0]?.message;

      if (error) {
        return c.html(
          webAdminsPage({ ...pageState(c.get('username')), passwordForm: { username, error } }),
          422,
        );
      }
      const query = new URLSearchParams({ notice: 'password-changed', username });
      return c.redirect(`/web-admins?${query}`, 303);
    })

    .post('/web-admins/:username/delete', (c) => {
      const username = c.req.param('username');
      const result = adminsService.remove(username, c.get('username'));
      if (!result.ok) {
        return c.html(
          webAdminsPage({
            ...pageState(c.get('username')),
            error: describeAdminFailure(result.reason),
          }),
          result.reason === 'not-found' ? 404 : 403,
        );
      }
      const query = new URLSearchParams({ notice: 'admin-removed', username });
      return c.redirect(`/web-admins?${query}`, 303);
    });
};
