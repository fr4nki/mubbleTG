import type { BotFullInfo } from 'grammy/types';
import type {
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
  logger: Logger;
};

export type BotOptions = {
  // Tests point the bot at a local fake instead of Telegram.
  apiRoot?: string;
  // Known bot info skips the getMe call on start.
  botInfo?: BotFullInfo;
};

export type FileLocation = {
  apiRoot: string;
  token: string;
};
