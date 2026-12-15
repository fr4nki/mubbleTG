import type { z } from 'zod';
import type { DelugeSettingsSchema, RpcEnvelopeSchema, TorrentsStatusSchema } from './schema.ts';

export type DelugeSettings = z.infer<typeof DelugeSettingsSchema>;

export type RpcEnvelope = z.infer<typeof RpcEnvelopeSchema>;

export type DelugeTorrent = z.infer<typeof TorrentsStatusSchema>[string];

export type RpcCall = <T>(method: string, params: unknown[], schema: z.ZodType<T>) => Promise<T>;
