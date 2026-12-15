import { createLogger } from '../../../../logger/index.ts';
import { createTestDatabase } from '../../../tests/test-database.ts';
import { createSettingsRepository } from '../settings.ts';

export const setupSettings = () => {
  const database = createTestDatabase();
  return { database, settings: createSettingsRepository(database, createLogger('silent')) };
};
