import type { ParsedPasswordHash } from '../types.ts';

const toBase64 = (buffer: Buffer) => buffer.toString('base64').replace(/=+$/, '');

export const encodePhc = ({ params, salt, hash }: ParsedPasswordHash): string =>
  `$argon2id$v=19$m=${params.memory},t=${params.passes},p=${params.parallelism}$${toBase64(salt)}$${toBase64(hash)}`;
