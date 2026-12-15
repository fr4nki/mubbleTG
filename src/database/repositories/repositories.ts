import type { Logger } from '../../logger/index.ts';
import type { Database } from '../types.ts';
import { createAdminsRepository } from './admins/index.ts';
import { createDestinationsRepository } from './destinations/index.ts';
import { createHistoryRepository } from './history/index.ts';
import { createSessionsRepository } from './sessions/index.ts';
import { createSettingsRepository } from './settings/index.ts';
import { createTelegramUsersRepository } from './telegram-users/index.ts';
import type { Repositories } from './types.ts';

export const createRepositories = (database: Database, logger: Logger): Repositories => ({
  settings: createSettingsRepository(database, logger),
  telegramUsers: createTelegramUsersRepository(database),
  destinations: createDestinationsRepository(database, logger),
  history: createHistoryRepository(database),
  admins: createAdminsRepository(database),
  sessions: createSessionsRepository(database),
});
