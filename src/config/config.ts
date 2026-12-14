import { z } from 'zod';
import { createLogger } from '../logger/index.ts';
import { EnvSchema } from './schema.ts';
import type { Config } from './types.ts';

export function loadConfigOrExit(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);

  if (!parsed.success) {
    // LOG_LEVEL itself may be invalid here, so the level can't come from env.
    createLogger('info').fatal(
      { errors: z.flattenError(parsed.error).fieldErrors },
      'Invalid environment variables',
    );
    process.exit(1);
  }

  return {
    port: parsed.data.PORT,
    logLevel: parsed.data.LOG_LEVEL,
  };
}
