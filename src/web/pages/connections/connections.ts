import { Hono } from 'hono';
import { TorrentClientSettingsSchema } from '../../../torrent-client/index.ts';
import type { AppEnv, ConnectionsPageDependencies } from '../../types.ts';
import { describeTorrentClientError, headerOptions } from '../helpers.ts';
import {
  describeBotError,
  invalidUrlError,
  noticeFromQuery,
  stateFromSettings,
  telegramStatus,
  torrentClientStatus,
  toTorrentClientSettings,
} from './helpers.ts';
import { TelegramFormSchema, TorrentClientFormSchema } from './schema.ts';
import type { TorrentClientFormValues } from './types.ts';
import { connectionsPage, statusLine } from './views.ts';

export const createConnectionsRoutes = ({
  settings,
  getBotInfo,
  checkTorrentClient,
  onBotTokenChanged,
}: ConnectionsPageDependencies) =>
  new Hono<AppEnv>()
    .get('/connections', (c) =>
      c.html(
        connectionsPage(
          { ...stateFromSettings(settings.get()), notice: noticeFromQuery(c.req.query()) },
          headerOptions(c),
        ),
      ),
    )

    .get('/connections/status/telegram', async (c) =>
      c.html(statusLine(await telegramStatus(settings.get().telegramBotToken, getBotInfo))),
    )

    .get('/connections/status/torrent-client', async (c) =>
      c.html(
        statusLine(await torrentClientStatus(settings.get().torrentClient, checkTorrentClient)),
      ),
    )

    .post('/connections/telegram', async (c) => {
      const state = stateFromSettings(settings.get());
      const form = TelegramFormSchema.safeParse(await c.req.parseBody());
      if (!form.success) {
        const error = form.error.issues[0]?.message;
        return c.html(
          connectionsPage({ ...state, telegram: { ...state.telegram, error } }, headerOptions(c)),
          422,
        );
      }

      const bot = await getBotInfo(form.data.token);
      if (!bot.ok) {
        const error = describeBotError(bot.reason);
        return c.html(
          connectionsPage({ ...state, telegram: { ...state.telegram, error } }, headerOptions(c)),
          422,
        );
      }

      settings.set('telegramBotToken', form.data.token);
      onBotTokenChanged();
      return c.redirect(
        `/connections?notice=telegram-saved&bot=${encodeURIComponent(bot.username)}`,
        303,
      );
    })

    .post('/connections/telegram/delete', (c) => {
      settings.clear('telegramBotToken');
      onBotTokenChanged();
      return c.redirect('/connections?notice=telegram-deleted', 303);
    })

    .post('/connections/torrent-client', async (c) => {
      const current = settings.get();
      const state = stateFromSettings(current);
      const renderError = (error: string, values: TorrentClientFormValues) =>
        c.html(
          connectionsPage(
            { ...state, torrentClient: { ...state.torrentClient, values, error } },
            headerOptions(c),
          ),
          422,
        );

      const form = TorrentClientFormSchema.safeParse(await c.req.parseBody());
      if (!form.success) {
        const { values } = state.torrentClient;
        return renderError(invalidUrlError(values.type), values);
      }
      const values = { type: form.data.type, url: form.data.url, username: form.data.username };

      const candidate = TorrentClientSettingsSchema.safeParse(
        toTorrentClientSettings(form.data, current.torrentClient),
      );
      if (!candidate.success) {
        // Only Deluge requires a password; anything else wrong here is the URL.
        const field = candidate.error.issues[0]?.path[0];
        const error = field === 'password' ? 'Enter the password' : invalidUrlError(values.type);
        return renderError(error, values);
      }

      try {
        const info = await checkTorrentClient(candidate.data);
        settings.set('torrentClient', candidate.data);
        const query = new URLSearchParams({
          notice: 'torrent-client-saved',
          client: info.client,
          version: info.version,
        });
        return c.redirect(`/connections?${query}`, 303);
      } catch (error) {
        return renderError(describeTorrentClientError(error), values);
      }
    });
