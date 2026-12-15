import type { Database } from '../types.ts';

export const readUserVersion = (database: Database): number => {
  const row = database.prepare('PRAGMA user_version').get() as { user_version: number } | undefined;
  return row?.user_version ?? 0;
};
