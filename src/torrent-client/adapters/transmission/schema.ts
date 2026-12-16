import { z } from 'zod';

export const TransmissionSettingsSchema = z.object({
  type: z.literal('transmission'),
  url: z.url({ protocol: /^https?$/ }),
  username: z.string().min(1).optional(),
  password: z.string().optional(),
});

export const RpcEnvelopeSchema = z.object({
  jsonrpc: z.literal('2.0'),
  result: z.unknown().optional(),
  error: z
    .object({
      code: z.number(),
      message: z.string(),
      data: z.object({ error_string: z.string().optional() }).optional(),
    })
    .optional(),
});

export const SessionInfoSchema = z.object({
  rpc_version_semver: z.string(),
  version: z.string(),
});

const TorrentRefSchema = z.object({
  id: z.number(),
  name: z.string(),
  hash_string: z.string(),
});

export const TorrentAddResultSchema = z.union([
  z.object({ torrent_added: TorrentRefSchema }),
  z.object({ torrent_duplicate: TorrentRefSchema }),
]);

export const TorrentGetResultSchema = z.object({
  torrents: z.array(
    z.object({
      hash_string: z.string(),
      name: z.string(),
      percent_done: z.number(),
      rate_download: z.number(),
      eta: z.number(),
      status: z.number().int(),
      download_dir: z.string(),
      error: z.number().int(),
      error_string: z.string(),
    }),
  ),
});

export const FreeSpaceResultSchema = z.object({
  size_bytes: z.number(),
});

export const EmptyResultSchema = z.unknown();
