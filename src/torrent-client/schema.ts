import { z } from 'zod';
import { TransmissionSettingsSchema } from './adapters/index.ts';

// qBittorrent and Deluge settings join this union when their adapters are added.
export const TorrentClientSettingsSchema = z.discriminatedUnion('type', [
  TransmissionSettingsSchema,
]);
