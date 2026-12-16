import { z } from 'zod';
import { HISTORY_CLEANUP_INTERVALS } from '../../../database/index.ts';
import { PAGE_SIZE } from './constants.ts';

const id = z
  .string()
  .regex(/^\d{1,15}$/)
  .transform(Number);

export const BeforeQuerySchema = id;

// The ids of one page's rows whose status the client is asked about.
export const IdsQuerySchema = z
  .string()
  .regex(new RegExp(`^\\d{1,15}(,\\d{1,15}){0,${PAGE_SIZE - 1}}$`))
  .transform((value) => value.split(',').map(Number));

export const CleanupFormSchema = z.object({
  // A checkbox is sent only when it is ticked.
  enabled: z
    .literal('on')
    .optional()
    .transform((value) => value === 'on'),
  interval: z.enum(HISTORY_CLEANUP_INTERVALS, { error: 'Choose how often to clean up' }),
  keep: z
    .string()
    .trim()
    .regex(/^\d{1,9}$/, 'Keep: enter a whole number')
    .transform(Number)
    .refine((keep) => keep >= 1, 'Keep at least 1 entry'),
});
