import type { AdminsRepository } from './admins/index.ts';
import type { DestinationsRepository } from './destinations/index.ts';
import type { HistoryRepository } from './history/index.ts';
import type { SessionsRepository } from './sessions/index.ts';
import type { SettingsRepository } from './settings/index.ts';
import type { TelegramUsersRepository } from './telegram-users/index.ts';

export type Repositories = {
  settings: SettingsRepository;
  telegramUsers: TelegramUsersRepository;
  destinations: DestinationsRepository;
  history: HistoryRepository;
  admins: AdminsRepository;
  sessions: SessionsRepository;
};
