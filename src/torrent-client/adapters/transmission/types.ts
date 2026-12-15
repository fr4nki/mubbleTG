import type { z } from 'zod';
import type { TorrentGetResultSchema, TransmissionSettingsSchema } from './schema.ts';

export type TransmissionSettings = z.infer<typeof TransmissionSettingsSchema>;

export type RpcTorrent = z.infer<typeof TorrentGetResultSchema>['torrents'][number];

export type RpcCall = <T>(
  method: string,
  params: Record<string, unknown>,
  schema: z.ZodType<T>,
) => Promise<T>;
