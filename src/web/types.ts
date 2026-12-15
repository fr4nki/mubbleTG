import type { AdminsService, AuthService } from '../auth/index.ts';
import type {
  DestinationsRepository,
  SettingsRepository,
  TelegramUsersRepository,
} from '../database/index.ts';
import type { Logger } from '../logger/index.ts';
import type { BotInfoResult, SendMessageResult } from '../telegram/index.ts';
import type { ClientInfo, TorrentClientSettings } from '../torrent-client/index.ts';

export type WebAuthDependencies = {
  authService: AuthService | undefined;
  cookieSecure: boolean;
};

export type SettingsPageDependencies = {
  settings: SettingsRepository;
  getBotInfo: (token: string) => Promise<BotInfoResult>;
  checkTorrentClient: (settings: TorrentClientSettings) => Promise<ClientInfo>;
  // The bot runs inside this process and must pick up a new token without a restart.
  onBotTokenChanged: () => void;
};

export type DestinationsPageDependencies = {
  destinations: DestinationsRepository;
  settings: SettingsRepository;
  directoryExists: (client: TorrentClientSettings, path: string) => Promise<boolean>;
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
  SettingsPageDependencies &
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
