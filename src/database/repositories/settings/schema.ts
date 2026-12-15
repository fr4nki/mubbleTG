import { z } from 'zod';
import { TorrentClientSettingsSchema } from '../../../torrent-client/index.ts';

export const SettingsSchema = z.object({
  telegramBotToken: z.string().min(1).optional(),
  torrentClient: TorrentClientSettingsSchema.optional(),
});
