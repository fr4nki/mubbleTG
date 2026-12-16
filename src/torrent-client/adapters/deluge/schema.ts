import { z } from 'zod';

export const DelugeSettingsSchema = z.object({
  type: z.literal('deluge'),
  url: z.url({ protocol: /^https?$/ }),
  // The web UI has a password and no username.
  password: z.string().min(1),
});

export const RpcEnvelopeSchema = z.object({
  result: z.unknown(),
  error: z.object({ message: z.string(), code: z.number() }).nullable(),
});

export const BooleanResultSchema = z.boolean();

// Each host is [id, hostname, port, username].
export const HostsSchema = z.array(z.tuple([z.string()], z.unknown()));

export const VersionSchema = z.string();

export const TorrentIdSchema = z.string().nullable();

export const TorrentNamesSchema = z.record(z.string(), z.object({ name: z.string() }));

export const TorrentsStatusSchema = z.record(
  z.string(),
  z.object({
    name: z.string(),
    state: z.string(),
    progress: z.number(),
    download_payload_rate: z.number(),
    eta: z.number(),
    download_location: z.string(),
    message: z.string(),
  }),
);

export const FreeSpaceSchema = z.number();

export const EmptyResultSchema = z.unknown();
