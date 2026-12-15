import { type Context, Hono } from 'hono';
import type { AppEnv, TelegramUsersPageDependencies } from '../../types.ts';
import { textField } from '../helpers.ts';
import { noticeFromQuery, noticeUrl, notifyAccessGranted, parseTelegramId } from './helpers.ts';
import { NewTelegramUserFormSchema, RenameTelegramUserFormSchema } from './schema.ts';
import type { TelegramUsersPageState } from './types.ts';
import { telegramUsersPage } from './views.ts';

export const createTelegramUsersRoutes = ({
  telegramUsers,
  settings,
  sendMessage,
}: TelegramUsersPageDependencies) => {
  const pageState = (c: Context<AppEnv>): TelegramUsersPageState => ({
    users: telegramUsers.list(),
    currentUsername: c.get('username'),
  });

  const findUser = (param: string) => {
    const telegramId = parseTelegramId(param);
    return telegramId === undefined ? undefined : telegramUsers.get(telegramId);
  };

  const userGone = (c: Context<AppEnv>) =>
    c.html(telegramUsersPage({ ...pageState(c), error: 'This user no longer exists' }), 404);

  return new Hono<AppEnv>()
    .get('/telegram-users', (c) =>
      c.html(telegramUsersPage({ ...pageState(c), notice: noticeFromQuery(c.req.query()) })),
    )

    .post('/telegram-users', async (c) => {
      const body = await c.req.parseBody();
      const form = NewTelegramUserFormSchema.safeParse(body);
      if (form.success && !telegramUsers.get(form.data.telegramId)) {
        telegramUsers.save(form.data);
        const notified = await notifyAccessGranted({ settings, sendMessage }, form.data.telegramId);
        return c.redirect(noticeUrl('user-added', form.data.name, notified), 303);
      }

      const error = form.success
        ? 'This Telegram ID is already added'
        : (form.error.issues[0]?.message ?? 'Check the form');
      const createForm = {
        telegramId: textField(body, 'telegramId'),
        name: textField(body, 'name'),
        error,
      };
      return c.html(telegramUsersPage({ ...pageState(c), createForm }), 422);
    })

    .post('/telegram-users/:telegramId/rename', async (c) => {
      const user = findUser(c.req.param('telegramId'));
      if (!user) return userGone(c);

      const body = await c.req.parseBody();
      const form = RenameTelegramUserFormSchema.safeParse(body);
      if (form.success) {
        telegramUsers.save({ telegramId: user.telegramId, name: form.data.name });
        return c.redirect(noticeUrl('user-renamed', form.data.name), 303);
      }

      const renameForm = {
        telegramId: user.telegramId,
        name: textField(body, 'name'),
        error: form.error.issues[0]?.message ?? 'Check the form',
      };
      return c.html(telegramUsersPage({ ...pageState(c), renameForm }), 422);
    })

    .post('/telegram-users/:telegramId/delete', (c) => {
      const user = findUser(c.req.param('telegramId'));
      if (!user) return userGone(c);

      telegramUsers.remove(user.telegramId);
      return c.redirect(noticeUrl('user-removed', user.name), 303);
    });
};
