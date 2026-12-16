import type {
  HistoryCleanupSettings,
  HistoryRepository,
  SettingsRepository,
} from '../database/index.ts';
import type { Logger } from '../logger/index.ts';

export type HistoryCleanupDependencies = {
  settings: SettingsRepository;
  history: HistoryRepository;
  logger: Logger;
  now?: () => Date;
};

export type HistoryCleanupState = {
  settings: HistoryCleanupSettings;
  lastRunAt: string | undefined;
  total: number;
  // What a cleanup by the saved settings would remove right now.
  prunable: number;
};

export type HistoryCleanup = {
  // Checks at once, then once a day: a restart doesn't postpone a cleanup that is due.
  start(): void;
  stop(): void;
  // Cleans if the automatic cleanup is on and due; returns how many entries went, if it ran.
  checkNow(): number | undefined;
  // Saves the settings and checks again; a cleanup that was just turned on runs at once.
  configure(settings: HistoryCleanupSettings): number | undefined;
  // By the saved number to keep, whether the automatic cleanup is on or not.
  cleanNow(): number;
  state(): HistoryCleanupState;
};
