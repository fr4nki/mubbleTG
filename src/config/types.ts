import type { z } from 'zod';
import type { EnvSchema } from './schema.ts';

export type Env = z.infer<typeof EnvSchema>;

export type Config = {
  port: number;
  logLevel: Env['LOG_LEVEL'];
};
