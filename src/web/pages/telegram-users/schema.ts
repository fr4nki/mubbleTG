import { z } from 'zod';
import { MAX_TELEGRAM_USER_NAME_LENGTH } from '../../../database/index.ts';

// Bot API: user IDs have at most 52 significant bits.
const MAX_TELEGRAM_ID = 2 ** 52 - 1;

const name = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(MAX_TELEGRAM_USER_NAME_LENGTH, `Name: up to ${MAX_TELEGRAM_USER_NAME_LENGTH} characters`);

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

// An access request is allowed under a name that can be changed in its dialog; a blocked user keeps theirs.
export const AllowTelegramUserFormSchema = z.object({ name: name.optional() });
