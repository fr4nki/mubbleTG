import { z } from 'zod';
import {
  DelugeSettingsSchema,
  QbittorrentSettingsSchema,
  TransmissionSettingsSchema,
} from './adapters/index.ts';

export const TorrentClientSettingsSchema = z.discriminatedUnion('type', [
  TransmissionSettingsSchema,
  QbittorrentSettingsSchema,
  DelugeSettingsSchema,
]);
