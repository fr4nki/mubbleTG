export { initDatabaseOrExit } from './database.ts';
export type {
  Admin,
  AdminsRepository,
  Destination,
  DestinationsRepository,
  HistoryCleanupInterval,
  HistoryCleanupSettings,
  HistoryEntry,
  HistoryOutcome,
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
  DEFAULT_HISTORY_CLEANUP,
  destinationTitle,
  HISTORY_CLEANUP_INTERVALS,
  MAX_DESTINATION_LABEL_LENGTH,
} from './repositories/index.ts';
export type { Database } from './types.ts';
