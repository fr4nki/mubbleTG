import { z } from 'zod';
import { normalizeDirectory, splitList } from './helpers.ts';

const ARGON2ID_HASH = /^\$argon2id\$v=19\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/;

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const PORT_ERROR = 'must be a port number from 1 to 65535';
const BOOLEAN_ERROR = 'must be true or false';

const DestinationsSchema = z
  .string()
  .transform(splitList)
  .pipe(
    z
      .array(
        z.string().startsWith('/', 'every folder must be an absolute path, e.g. /media/movies'),
      )
      .min(1, 'must list at least one folder')
      .transform((paths) => paths.map(normalizeDirectory))
      .refine((paths) => new Set(paths).size === paths.length, 'lists the same folder twice'),
  );

export const EnvSchema = z
  .object({
    PORT: z.coerce
      .number({ error: PORT_ERROR })
      .int(PORT_ERROR)
      .min(1, PORT_ERROR)
      .max(65535, PORT_ERROR)
      .default(3000),
    LOG_LEVEL: z
      .enum(LOG_LEVELS, { error: `must be one of: ${LOG_LEVELS.join(', ')}` })
      .default('info'),
    DATABASE_PATH: z.string().min(1, 'must not be empty').default('data/app.db'),
    PUBLIC_URL: z.url({
      protocol: /^https?$/,
      error: 'must be an http(s) URL, e.g. https://mubble.example.com',
    }),
    DESTINATIONS: DestinationsSchema,
    AUTH_ENABLED: z.stringbool({ error: BOOLEAN_ERROR }).default(false),
    ADMIN_USERNAME: z.string().min(1, 'must not be empty').optional(),
    ADMIN_PASSWORD_HASH: z
      .string()
      .regex(ARGON2ID_HASH, 'must be an argon2id hash from `npm run getPasswordHash`')
      .optional(),
    COOKIE_SECURE: z.stringbool({ error: BOOLEAN_ERROR }).default(false),
  })
  .superRefine((env, context) => {
    if (!env.AUTH_ENABLED) return;
    for (const key of ['ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH'] as const) {
      if (!env[key]) {
        context.addIssue({
          code: 'custom',
          path: [key],
          message: 'required when AUTH_ENABLED=true',
        });
      }
    }
  });
