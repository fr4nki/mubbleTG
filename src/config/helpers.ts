import { posix } from 'node:path';
import type { z } from 'zod';

// "/media/movies/" and "/media//movies" must count as the same folder as "/media/movies".
export const normalizeDirectory = (path: string): string =>
  posix.normalize(path).replace(/(.)\/+$/, '$1');

export const splitList = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');

// One "ENV KEY: reason" line per variable; zod's own wording for a missing value is just "required".
export const describeEnvIssues = (error: z.ZodError, env: NodeJS.ProcessEnv): string[] => {
  const reasons = new Map<string, string>();
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'environment');
    if (reasons.has(key)) continue;
    const missing = issue.code === 'invalid_type' && env[key] === undefined;
    reasons.set(key, missing ? 'required' : issue.message);
  }
  return [...reasons].map(([key, reason]) => `ENV ${key}: ${reason}`);
};
