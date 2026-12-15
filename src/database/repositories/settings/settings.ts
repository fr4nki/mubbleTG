import type { Logger } from '../../../logger/index.ts';
import type { Database } from '../../types.ts';
import { parseJson } from './helpers.ts';
import { SettingsSchema } from './schema.ts';
import type { SettingRow, Settings, SettingsRepository } from './types.ts';

export const createSettingsRepository = (
  database: Database,
  logger: Logger,
): SettingsRepository => {
  const selectAll = database.prepare('SELECT key, value FROM settings');
  const upsert = database.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
  );
  const remove = database.prepare('DELETE FROM settings WHERE key = ?');

  return {
    // An invalid stored value (e.g. after a schema change) counts as unset, so the service
    // still starts and the web UI asks for it again instead of crashing.
    get() {
      const stored = new Map((selectAll.all() as SettingRow[]).map((row) => [row.key, row.value]));
      const settings: Record<string, unknown> = {};

      for (const [key, schema] of Object.entries(SettingsSchema.shape)) {
        const raw = stored.get(key);
        if (raw === undefined) continue;
        const parsed = schema.unwrap().safeParse(parseJson(raw));
        if (parsed.success) settings[key] = parsed.data;
        else logger.warn({ key }, 'Stored setting is invalid and is ignored');
      }

      return settings as Settings;
    },

    set(key, value) {
      const parsed = SettingsSchema.shape[key].unwrap().parse(value);
      upsert.run(key, JSON.stringify(parsed));
    },

    clear(key) {
      remove.run(key);
    },
  };
};
