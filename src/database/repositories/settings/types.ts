import type { z } from 'zod';
import type { HistoryCleanupSchema, SettingsSchema } from './schema.ts';

export type Settings = z.infer<typeof SettingsSchema>;

export type SettingKey = keyof Settings;

export type HistoryCleanupSettings = z.infer<typeof HistoryCleanupSchema>;

export type HistoryCleanupInterval = HistoryCleanupSettings['interval'];

export type SettingRow = {
  key: string;
  value: string;
};

export type SettingsRepository = {
  get(): Settings;
  set<K extends SettingKey>(key: K, value: NonNullable<Settings[K]>): void;
  clear(key: SettingKey): void;
};
