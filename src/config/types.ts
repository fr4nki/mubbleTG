import type { z } from 'zod';
import type { EnvSchema } from './schema.ts';

export type Env = z.infer<typeof EnvSchema>;

export type AuthConfig =
  { enabled: false } | { enabled: true; adminUsername: string; adminPasswordHash: string };

export type Config = {
  port: number;
  logLevel: Env['LOG_LEVEL'];
  databasePath: string;
  publicOrigin: string;
  destinations: string[];
  auth: AuthConfig;
  cookieSecure: boolean;
};
