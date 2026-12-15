import { z } from 'zod';
import { MAX_DESTINATION_LABEL_LENGTH } from '../../../database/index.ts';
import { DESTINATION_ICONS } from './constants.ts';

export const EditDestinationFormSchema = z.object({
  icon: z
    .string()
    .default('')
    .refine((icon) => icon === '' || DESTINATION_ICONS.includes(icon), 'Pick an icon from the list')
    .transform((icon) => icon || undefined),
  label: z
    .string()
    .trim()
    .min(1, 'Enter a label')
    .max(MAX_DESTINATION_LABEL_LENGTH, `Label: up to ${MAX_DESTINATION_LABEL_LENGTH} characters`),
});

export const MoveDestinationFormSchema = z.object({
  direction: z.enum(['up', 'down']),
});
