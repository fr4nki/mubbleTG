import { createLogger } from '../logger/index.ts';
import { describeEnvIssues } from './helpers.ts';
import { EnvSchema } from './schema.ts';
import type { Config } from './types.ts';

export function loadConfigOrExit(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);

  if (!parsed.success) {
    // LOG_LEVEL itself may be invalid here, so the level can't come from env.
    const logger = createLogger('info');
    for (const line of describeEnvIssues(parsed.error, env)) logger.fatal(line);
    process.exit(1);
  }

  const { data } = parsed;
  return {
    port: data.PORT,
    logLevel: data.LOG_LEVEL,
    databasePath: data.DATABASE_PATH,
    publicOrigin: new URL(data.PUBLIC_URL).origin,
    destinations: data.DESTINATIONS,
    auth:
      data.AUTH_ENABLED && data.ADMIN_USERNAME && data.ADMIN_PASSWORD_HASH
        ? {
            enabled: true,
            adminUsername: data.ADMIN_USERNAME,
            adminPasswordHash: data.ADMIN_PASSWORD_HASH,
          }
        : { enabled: false },
    cookieSecure: data.COOKIE_SECURE,
  };
}
