import { z } from 'zod';

// Bot API: user IDs have at most 52 significant bits.
const MAX_TELEGRAM_ID = 2 ** 52 - 1;

const name = z.string().trim().min(1, 'Enter a name').max(64, 'Name: up to 64 characters');

export const NewTelegramUserFormSchema = z.object({
  telegramId: z
    .string()
    .trim()
    .regex(/^-?\d+$/, 'Telegram ID must be a number')
    .refine(
      (value) => !value.startsWith('-'),
      'Negative IDs belong to groups and channels; enter a user ID',
    )
    .transform(Number)
    .refine((id) => id >= 1 && id <= MAX_TELEGRAM_ID, 'This is not a valid Telegram user ID'),
  name,
});

export const RenameTelegramUserFormSchema = z.object({ name });
