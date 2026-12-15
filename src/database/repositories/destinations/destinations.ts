import type { Logger } from '../../../logger/index.ts';
import { runInTransaction } from '../../helpers/index.ts';
import type { Database } from '../../types.ts';
import { defaultLabel, toDestination } from './helpers.ts';
import type { DestinationRow, DestinationsRepository } from './types.ts';

export const createDestinationsRepository = (
  database: Database,
  logger: Logger,
): DestinationsRepository => {
  const selectAll = database.prepare('SELECT * FROM destinations ORDER BY position, id');
  const selectOne = database.prepare('SELECT * FROM destinations WHERE id = ?');
  const insert = database.prepare(
    `INSERT INTO destinations (label, path, position)
     VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM destinations))`,
  );
  const updateLook = database.prepare(
    'UPDATE destinations SET label = ?, icon = ? WHERE id = ? RETURNING *',
  );
  const removeByPath = database.prepare('DELETE FROM destinations WHERE path = ?');
  const setPosition = database.prepare('UPDATE destinations SET position = ? WHERE id = ?');

  const list = () => (selectAll.all() as DestinationRow[]).map(toDestination);

  return {
    list,

    get(id) {
      const row = selectOne.get(id) as DestinationRow | undefined;
      return row && toDestination(row);
    },

    update(id, { label, icon }) {
      const row = updateLook.get(label, icon ?? null, id) as DestinationRow | undefined;
      return row && toDestination(row);
    },

    reorder(ids) {
      runInTransaction(database, () => {
        const existing = list().map((destination) => destination.id);
        const requested = new Set(ids);
        const isPermutation =
          ids.length === existing.length &&
          requested.size === ids.length &&
          existing.every((id) => requested.has(id));
        if (!isPermutation) {
          throw new Error('Reorder must list every destination exactly once');
        }
        ids.forEach((id, position) => {
          setPosition.run(position, id);
        });
      });
    },

    sync(paths) {
      const result = runInTransaction(database, () => {
        const existing = new Set(list().map((destination) => destination.path));
        const wanted = new Set(paths);
        const removed = [...existing].filter((path) => !wanted.has(path));
        const added = paths.filter((path) => !existing.has(path));
        for (const path of removed) removeByPath.run(path);
        for (const path of added) insert.run(defaultLabel(path), path);
        return { added, removed };
      });
      if (result.added.length > 0 || result.removed.length > 0) {
        logger.info(result, 'Destinations updated from DESTINATIONS');
      }
      return result;
    },
  };
};
