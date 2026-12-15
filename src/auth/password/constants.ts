import type { Argon2Params } from './types.ts';

// OWASP Password Storage Cheat Sheet minimum for argon2id: 19 MiB, 2 passes, 1 lane.
export const ARGON2_PARAMS: Argon2Params = { memory: 19_456, passes: 2, parallelism: 1 };

export const SALT_LENGTH = 16;

export const HASH_LENGTH = 32;
