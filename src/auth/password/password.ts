import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ARGON2_PARAMS, HASH_LENGTH, SALT_LENGTH } from './constants.ts';
import { encodePhc, parsePhc } from './helpers/index.ts';

const argon2Async = promisify(argon2);

export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(SALT_LENGTH);
  const hash = await argon2Async('argon2id', {
    message: password,
    nonce: salt,
    tagLength: HASH_LENGTH,
    ...ARGON2_PARAMS,
  });
  return encodePhc({ params: ARGON2_PARAMS, salt, hash });
};

export const verifyPassword = async (password: string, encoded: string): Promise<boolean> => {
  const parsed = parsePhc(encoded);
  if (!parsed) return false;
  const hash = await argon2Async('argon2id', {
    message: password,
    nonce: parsed.salt,
    tagLength: parsed.hash.length,
    ...parsed.params,
  });
  return timingSafeEqual(hash, parsed.hash);
};
