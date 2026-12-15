import { createLogger } from '../../logger/index.ts';
import { openDatabase } from '../connection.ts';
import { migrate } from '../migrate.ts';
import type { Database } from '../types.ts';

export const createTestDatabase = (): Database => {
  const database = openDatabase(':memory:');
  migrate(database, createLogger('silent'));
  return database;
};
