import type { BotFullInfo } from 'grammy/types';
import type {
  Destination,
  DestinationsRepository,
  HistoryRepository,
  SettingsRepository,
  TelegramUsersRepository,
} from '../database/index.ts';
import type { Logger } from '../logger/index.ts';
import type { TorrentClient, TorrentClientSettings } from '../torrent-client/index.ts';

export type BotDependencies = {
  telegramUsers: TelegramUsersRepository;
  destinations: DestinationsRepository;
  history: HistoryRepository;
  settings: SettingsRepository;
  createTorrentClient: (settings: TorrentClientSettings) => TorrentClient;
  moveMenus: MoveMenus;
  logger: Logger;
};

export type MoveMenus = {
  open(hash: string): void;
  close(hash: string): void;
  isOpen(hash: string): boolean;
};

export type BotOptions = {
  // Tests point the bot at a local fake instead of Telegram.
  apiRoot?: string;
  // Known bot info skips the getMe call on start.
  botInfo?: BotFullInfo;
};

// A folder the client has; freeSpace is undefined when the client doesn't report it.
export type FolderOption = {
  destination: Destination;
  freeSpace: number | undefined;
};

export type FileLocation = {
  apiRoot: string;
  token: string;
};
