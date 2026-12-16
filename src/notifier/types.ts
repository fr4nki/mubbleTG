import type { MoveMenus } from '../bot/index.ts';
import type {
  DestinationsRepository,
  HistoryRepository,
  SettingsRepository,
  TelegramUsersRepository,
} from '../database/index.ts';
import type { Logger } from '../logger/index.ts';
import type {
  EditMessageOptions,
  EditMessageResult,
  SendMessageOptions,
  SendMessageResult,
} from '../telegram/index.ts';
import type { TorrentClient, TorrentClientSettings } from '../torrent-client/index.ts';

export type NotifierDependencies = {
  settings: SettingsRepository;
  history: HistoryRepository;
  destinations: DestinationsRepository;
  moveMenus: MoveMenus;
  telegramUsers: TelegramUsersRepository;
  createTorrentClient: (settings: TorrentClientSettings) => TorrentClient;
  sendMessage: (
    token: string,
    chatId: number,
    text: string,
    options?: SendMessageOptions,
  ) => Promise<SendMessageResult>;
  editMessage: (
    token: string,
    chatId: number,
    messageId: number,
    text: string,
    options?: EditMessageOptions,
  ) => Promise<EditMessageResult>;
  logger: Logger;
};

// "skipped": nothing to watch, or the bot or the torrent client isn't set up.
export type CheckResult = 'done' | 'skipped' | 'client-failed';

export type Notifier = {
  start(): void;
  stop(): Promise<void>;
  // One round right away; tests use it instead of waiting for the timer.
  checkNow(): Promise<void>;
};
