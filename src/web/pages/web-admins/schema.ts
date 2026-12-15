import { z } from 'zod';

const MIN_PASSWORD_LENGTH = 8;

const passwordFields = {
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
  passwordConfirm: z.string(),
};

const passwordsMatch = (form: { password: string; passwordConfirm: string }) =>
  form.password === form.passwordConfirm;

const PASSWORDS_DIFFER = { message: 'Passwords do not match', path: ['passwordConfirm'] };

export const NewAdminFormSchema = z
  .object({
    username: z
      .string()
      .trim()
      .regex(
        /^[a-z0-9._-]{3,32}$/,
        'Username: 3–32 characters, lowercase letters, digits, dot, underscore or hyphen',
      ),
    ...passwordFields,
  })
  .refine(passwordsMatch, PASSWORDS_DIFFER);

export const ChangePasswordFormSchema = z
  .object(passwordFields)
  .refine(passwordsMatch, PASSWORDS_DIFFER);
