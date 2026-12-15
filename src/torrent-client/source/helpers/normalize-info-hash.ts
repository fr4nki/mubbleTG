import { InvalidTorrentSourceError } from '../errors.ts';
import { base32ToHex } from './base32-to-hex.ts';

export const normalizeInfoHash = (hash: string): string => {
  if (/^[0-9a-f]{40}$/i.test(hash)) return hash.toLowerCase();
  if (/^[a-z2-7]{32}$/i.test(hash)) return base32ToHex(hash);
  throw new InvalidTorrentSourceError(`Unsupported info hash format: ${hash}`);
};
