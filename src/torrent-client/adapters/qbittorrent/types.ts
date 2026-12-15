import type { z } from 'zod';
import type { QbittorrentSettingsSchema, TorrentsInfoSchema } from './schema.ts';

export type QbittorrentSettings = z.infer<typeof QbittorrentSettingsSchema>;

export type QbittorrentTorrent = z.infer<typeof TorrentsInfoSchema>[number];

export type RequestBody = URLSearchParams | FormData;
