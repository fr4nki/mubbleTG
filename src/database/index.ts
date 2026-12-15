export { initDatabaseOrExit } from './database.ts';
export type {
  Admin,
  AdminsRepository,
  Destination,
  DestinationsRepository,
  HistoryRepository,
  NewHistoryEntry,
  NewSession,
  NewTelegramUser,
  OpenHistoryEntry,
  Repositories,
  SessionsRepository,
  SettingKey,
  Settings,
  SettingsRepository,
  TelegramUser,
  TelegramUsersRepository,
} from './repositories/index.ts';
export {
  createRepositories,
  destinationTitle,
  MAX_DESTINATION_LABEL_LENGTH,
} from './repositories/index.ts';
export type { Database } from './types.ts';
