import { z } from 'zod';
import { CLIENT_TYPES } from './constants.ts';

export const TelegramFormSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^\d+:[A-Za-z0-9_-]{30,}$/, 'Invalid token format: expected 123456789:AA…'),
});

// Fields of other clients are only hidden, so the browser may send them; each client takes its own.
export const TorrentClientFormSchema = z.object({
  type: z.enum(CLIENT_TYPES),
  url: z.string().trim(),
  username: z.string().trim().default(''),
  password: z.string().default(''),
  apiKey: z.string().trim().default(''),
});
