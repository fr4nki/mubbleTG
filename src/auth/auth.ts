import { randomBytes } from 'node:crypto';
import { generateToken, hashToken } from './helpers/index.ts';
import { hashPassword, verifyPassword } from './password/index.ts';
import { createLoginThrottle } from './throttle.ts';
import type { AuthService, AuthServiceDependencies, InitAuthDependencies } from './types.ts';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const createAuthService = ({
  admins,
  sessions,
  logger,
}: AuthServiceDependencies): AuthService => {
  const throttle = createLoginThrottle();
  // Unknown usernames are checked against this hash too, so response time doesn't reveal which exist.
  const dummyHash = hashPassword(randomBytes(16).toString('hex'));

  return {
    async login(username, password) {
      const now = new Date();
      const retryAfterMs = throttle.retryAfterMs(username, now.getTime());
      if (retryAfterMs > 0) {
        return {
          ok: false,
          reason: 'throttled',
          retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
        };
      }

      const admin = admins.get(username);
      const matches = await verifyPassword(password, admin?.passwordHash ?? (await dummyHash));
      if (!admin || !matches) {
        throttle.recordFailure(username, now.getTime());
        logger.warn({ username }, 'Login failed');
        return { ok: false, reason: 'invalid' };
      }

      throttle.reset(username);
      sessions.removeExpired(now);
      const token = generateToken();
      const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
      sessions.create({ tokenHash: hashToken(token), username, expiresAt });
      logger.info({ username }, 'Login succeeded');
      return { ok: true, token, expiresAt };
    },

    authenticate(token) {
      return sessions.findValid(hashToken(token), new Date())?.username;
    },

    logout(token) {
      sessions.remove(hashToken(token));
    },
  };
};

export const initAuth = ({
  config,
  admins,
  sessions,
  logger,
}: InitAuthDependencies): AuthService | undefined => {
  if (!config.enabled) {
    logger.warn(
      'Authentication is disabled (AUTH_ENABLED=false): anyone who can reach the web UI can use it',
    );
    return undefined;
  }

  admins.syncEnvAdmin(config.adminUsername, config.adminPasswordHash);
  return createAuthService({ admins, sessions, logger });
};
