import { type Context, Hono } from 'hono';
import type { AppEnv, TorrentHistoryPageDependencies } from '../../types.ts';
import { headerOptions, textField } from '../helpers.ts';
import { PAGE_SIZE } from './constants.ts';
import { fetchLiveStatuses, noticeFromQuery, noticeUrl } from './helpers.ts';
import { BeforeQuerySchema, CleanupFormSchema, IdsQuerySchema } from './schema.ts';
import type { TorrentHistoryPageState } from './types.ts';
import { entryRows, liveStatusList, torrentHistoryPage } from './views.ts';

export const createTorrentHistoryRoutes = (deps: TorrentHistoryPageDependencies) => {
  const { history, historyCleanup } = deps;

  // One extra row tells whether "Show more" has anything left to show.
  const page = (before?: number) => {
    const rows = history.list({ before, limit: PAGE_SIZE + 1 });
    const entries = rows.slice(0, PAGE_SIZE);
    const moreBefore = rows.length > PAGE_SIZE ? entries.at(-1)?.id : undefined;
    return { entries, moreBefore };
  };

  const pageState = (c: Context<AppEnv>): TorrentHistoryPageState => ({
    ...page(),
    cleanup: historyCleanup.state(),
    header: headerOptions(c),
  });

  return (
    new Hono<AppEnv>()
      .get('/torrent-history', (c) =>
        c.html(torrentHistoryPage({ ...pageState(c), notice: noticeFromQuery(c.req.query()) })),
      )

      .get('/torrent-history/more', (c) => {
        const before = BeforeQuerySchema.safeParse(c.req.query('before'));
        if (!before.success) return c.text('Unknown page', 400);
        const { entries, moreBefore } = page(before.data);
        return c.html(entryRows(entries, moreBefore));
      })

      // Always 200 and only out-of-band swaps: each status replaces its own placeholder.
      .get('/torrent-history/progress', async (c) => {
        const ids = IdsQuerySchema.safeParse(c.req.query('ids'));
        if (!ids.success) return c.text('Unknown entries', 400);
        const entries = history.find(ids.data);
        const open = entries.filter((entry) => entry.closedAt === undefined);
        const statuses = await fetchLiveStatuses(deps, open);
        return c.html(liveStatusList(entries, statuses));
      })

      .post('/torrent-history/cleanup', async (c) => {
        const body = await c.req.parseBody();
        const form = CleanupFormSchema.safeParse(body);
        if (form.success) {
          return c.redirect(noticeUrl('cleanup-saved', historyCleanup.configure(form.data)), 303);
        }

        const cleanupForm = {
          enabled: body.enabled === 'on',
          interval: textField(body, 'interval'),
          keep: textField(body, 'keep'),
          error: form.error.issues[0]?.message ?? 'Check the form',
        };
        return c.html(torrentHistoryPage({ ...pageState(c), cleanupForm }), 422);
      })

      .post('/torrent-history/cleanup-now', (c) =>
        c.redirect(noticeUrl('cleaned', historyCleanup.cleanNow()), 303),
      )
  );
};
