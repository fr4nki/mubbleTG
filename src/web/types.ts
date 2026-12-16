import type { AdminsService, AuthService } from '../auth/index.ts';
import type {
  DestinationsRepository,
  HistoryRepository,
  SettingsRepository,
  TelegramUsersRepository,
} from '../database/index.ts';
import type { HistoryCleanup } from '../history-cleanup/index.ts';
import type { Logger } from '../logger/index.ts';
import type { BotInfoResult, SendMessageResult } from '../telegram/index.ts';
import type {
  ClientInfo,
  DirectoryCheck,
  TorrentClientSettings,
  TorrentStatus,
} from '../torrent-client/index.ts';

export type WebAuthDependencies = {
  authService: AuthService | undefined;
  cookieSecure: boolean;
};

export type ConnectionsPageDependencies = {
  settings: SettingsRepository;
  getBotInfo: (token: string) => Promise<BotInfoResult>;
  checkTorrentClient: (settings: TorrentClientSettings) => Promise<ClientInfo>;
  // The bot runs inside this process and must pick up a new token without a restart.
  onBotTokenChanged: () => void;
};

export type HistoryPageDependencies = {
  history: HistoryRepository;
  historyCleanup: Pick<HistoryCleanup, 'configure' | 'cleanNow' | 'state'>;
  settings: SettingsRepository;
  getTorrents: (client: TorrentClientSettings, hashes: string[]) => Promise<TorrentStatus[]>;
  logger: Logger;
};

export type DestinationsPageDependencies = {
  destinations: DestinationsRepository;
  settings: SettingsRepository;
  checkDirectory: (client: TorrentClientSettings, path: string) => Promise<DirectoryCheck>;
};

export type TelegramUsersPageDependencies = {
  telegramUsers: TelegramUsersRepository;
  settings: SettingsRepository;
  sendMessage: (token: string, chatId: number, text: string) => Promise<SendMessageResult>;
};

export type WebAdminsPageDependencies = {
  adminsService: AdminsService;
  authEnabled: boolean;
  cookieSecure: boolean;
};

export type WebDependencies = WebAuthDependencies &
  HistoryPageDependencies &
  ConnectionsPageDependencies &
  DestinationsPageDependencies &
  TelegramUsersPageDependencies &
  Pick<WebAdminsPageDependencies, 'adminsService'> & {
    publicOrigin: string;
    logger: Logger;
  };

export type AppEnv = {
  Variables: {
    username: string | undefined;
  };
};
