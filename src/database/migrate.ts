import type { Logger } from '../logger/index.ts';
import { loadMigrations, readUserVersion, runInTransaction } from './helpers/index.ts';
import type { Database } from './types.ts';

const MIGRATIONS_DIRECTORY = new URL('./migrations/', import.meta.url);

export const migrate = (database: Database, logger: Logger): void => {
  const migrations = loadMigrations(MIGRATIONS_DIRECTORY);
  const current = readUserVersion(database);

  if (current > migrations.length) {
    throw new Error(
      `Database schema version ${current} is newer than the latest migration ${migrations.length}`,
    );
  }

  for (const migration of migrations.slice(current)) {
    runInTransaction(database, () => {
      database.exec(migration.sql);
      database.exec(`PRAGMA user_version = ${migration.version}`);
    });
    logger.info({ version: migration.version, name: migration.name }, 'Migration applied');
  }
};
