import type { LoginThrottle } from './types.ts';

const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 60_000;

export const createLoginThrottle = (): LoginThrottle => {
  const attempts = new Map<string, { failures: number; blockedUntil: number }>();

  return {
    retryAfterMs(username, now) {
      const entry = attempts.get(username);
      return entry ? Math.max(0, entry.blockedUntil - now) : 0;
    },

    recordFailure(username, now) {
      // Entries whose block has long expired are dropped so random usernames can't grow the map forever.
      for (const [key, entry] of attempts) {
        if (entry.blockedUntil + MAX_DELAY_MS < now) attempts.delete(key);
      }
      const failures = (attempts.get(username)?.failures ?? 0) + 1;
      const delay = Math.min(BASE_DELAY_MS * 2 ** (failures - 1), MAX_DELAY_MS);
      attempts.set(username, { failures, blockedUntil: now + delay });
    },

    reset(username) {
      attempts.delete(username);
    },
  };
};
