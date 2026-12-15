import type { Logger } from '../logger/index.ts';
import { openDatabase } from './connection.ts';
import { readUserVersion } from './helpers/index.ts';
import { migrate } from './migrate.ts';
import type { Database } from './types.ts';

export const initDatabaseOrExit = (path: string, logger: Logger): Database => {
  try {
    const database = openDatabase(path);
    migrate(database, logger);
    logger.info({ path, schemaVersion: readUserVersion(database) }, 'Database ready');
    return database;
  } catch (error) {
    logger.fatal({ err: error, path }, 'Database initialization failed');
    process.exit(1);
  }
};
