import { z } from 'zod';

export const QbittorrentSettingsSchema = z.object({
  type: z.literal('qbittorrent'),
  url: z.url({ protocol: /^https?$/ }),
  username: z.string().min(1).optional(),
  password: z.string().optional(),
  // qBittorrent 5.2+, used instead of the username and password.
  apiKey: z.string().min(1).optional(),
});

export const VersionSchema = z.string().regex(/^v?\d+\.\d+/);

export const TorrentsInfoSchema = z.array(
  z.object({
    hash: z.string(),
    name: z.string(),
    state: z.string(),
    progress: z.number(),
    dlspeed: z.number(),
    eta: z.number(),
    save_path: z.string(),
  }),
);
