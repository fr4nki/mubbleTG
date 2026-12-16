import { z } from 'zod';
import { TorrentClientSettingsSchema } from '../../../torrent-client/index.ts';
import { HISTORY_CLEANUP_INTERVALS } from './constants.ts';

export const HistoryCleanupSchema = z.object({
  enabled: z.boolean(),
  interval: z.enum(HISTORY_CLEANUP_INTERVALS),
  // The newest entries that stay; entries of torrents still downloading always stay too.
  keep: z.int().min(1),
});

export const SettingsSchema = z.object({
  telegramBotToken: z.string().min(1).optional(),
  torrentClient: TorrentClientSettingsSchema.optional(),
  historyCleanup: HistoryCleanupSchema.optional(),
  historyCleanupLastRunAt: z.iso.datetime().optional(),
});
