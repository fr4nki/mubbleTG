import type { BencodeDictionary } from '../types.ts';

// A single-file torrent has "length"; a multi-file one lists "files", each with its own length.
export const torrentSize = (info: BencodeDictionary): number => {
  const length = info.get('length');
  if (typeof length === 'number') return length;
  const files = info.get('files');
  if (!Array.isArray(files)) return 0;
  return files.reduce<number>((total, file) => {
    const fileLength = file instanceof Map ? file.get('length') : undefined;
    return total + (typeof fileLength === 'number' ? fileLength : 0);
  }, 0);
};
