import type { Bot } from 'grammy';
import type { DestinationsRepository, SettingsRepository } from '../database/index.ts';
import type { Logger } from '../logger/index.ts';
import type { Notifier } from '../notifier/index.ts';
import type { BotInfoResult } from '../telegram/index.ts';
import type { TorrentClient, TorrentClientSettings } from '../torrent-client/index.ts';

export type BotHandle = Pick<Bot, 'start' | 'stop' | 'isRunning'>;

export type StartupCheckDependencies = {
  settings: SettingsRepository;
  destinations: DestinationsRepository;
  createTorrentClient: (settings: TorrentClientSettings) => TorrentClient;
  getBotInfo: (token: string) => Promise<BotInfoResult>;
  logger: Logger;
};

export type RuntimeDependencies = StartupCheckDependencies & {
  createBot: (token: string) => BotHandle;
  notifier: Pick<Notifier, 'start' | 'stop'>;
};

export type Runtime = {
  start(): Promise<void>;
  restartBot(): Promise<void>;
  stop(): Promise<void>;
};
