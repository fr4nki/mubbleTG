import { type Context, Hono } from 'hono';
import { destinationTitle } from '../../../database/index.ts';
import type { AppEnv, DestinationsPageDependencies } from '../../types.ts';
import { textField } from '../helpers.ts';
import { directoryStatus, movedOrder, noticeFromQuery, parseId, savedUrl } from './helpers.ts';
import { EditDestinationFormSchema, MoveDestinationFormSchema } from './schema.ts';
import type { DestinationsPageState } from './types.ts';
import { destinationsPage, statusValue } from './views.ts';

const GONE = 'This folder is no longer configured';

export const createDestinationsRoutes = ({
  destinations,
  settings,
  directoryExists,
}: DestinationsPageDependencies) => {
  const pageState = (c: Context<AppEnv>): DestinationsPageState => ({
    destinations: destinations.list(),
    currentUsername: c.get('username'),
  });

  const findDestination = (param: string) => {
    const id = parseId(param);
    return id === undefined ? undefined : destinations.get(id);
  };

  const gone = (c: Context<AppEnv>) =>
    c.html(destinationsPage({ ...pageState(c), error: GONE }), 404);

  return (
    new Hono<AppEnv>()
      .get('/destinations', (c) =>
        c.html(destinationsPage({ ...pageState(c), notice: noticeFromQuery(c.req.query()) })),
      )

      // Always 200: htmx swaps only successful responses, so an error status would leave "checking…".
      .get('/destinations/:id/status', async (c) => {
        const destination = findDestination(c.req.param('id'));
        if (!destination) return c.html(statusValue({ state: 'error', message: GONE }));
        const client = settings.get().torrentClient;
        return c.html(
          statusValue(await directoryStatus(client, destination.path, directoryExists)),
        );
      })

      .post('/destinations/:id/edit', async (c) => {
        const destination = findDestination(c.req.param('id'));
        if (!destination) return gone(c);

        const body = await c.req.parseBody();
        const form = EditDestinationFormSchema.safeParse(body);
        if (form.success) {
          destinations.update(destination.id, form.data);
          return c.redirect(savedUrl(destinationTitle(form.data)), 303);
        }

        const editForm = {
          id: destination.id,
          icon: textField(body, 'icon'),
          label: textField(body, 'label'),
          error: form.error.issues[0]?.message ?? 'Check the form',
        };
        return c.html(destinationsPage({ ...pageState(c), editForm }), 422);
      })

      .post('/destinations/:id/move', async (c) => {
        const destination = findDestination(c.req.param('id'));
        if (!destination) return gone(c);

        const form = MoveDestinationFormSchema.safeParse(await c.req.parseBody());
        if (!form.success) return c.text('Unknown direction', 400);

        const ids = destinations.list().map(({ id }) => id);
        destinations.reorder(movedOrder(ids, destination.id, form.data.direction));
        return c.redirect('/destinations', 303);
      })
  );
};
