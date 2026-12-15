import { z } from 'zod';

export const TelegramFormSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^\d+:[A-Za-z0-9_-]{30,}$/, 'Invalid token format: expected 123456789:AA…'),
});

export const TorrentClientFormSchema = z.object({
  type: z.literal('transmission'),
  url: z.string().trim(),
  username: z.string().trim(),
  password: z.string(),
});
