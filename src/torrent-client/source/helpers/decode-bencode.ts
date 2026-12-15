import type { BencodeDictionary, BencodeValue, DecodedBencode } from '../types.ts';

const INTEGER = 'i'.charCodeAt(0);
const LIST = 'l'.charCodeAt(0);
const DICTIONARY = 'd'.charCodeAt(0);
const END = 'e'.charCodeAt(0);
const COLON = ':'.charCodeAt(0);
const MAX_DEPTH = 64;

const textDecoder = new TextDecoder();

// Keeps the raw bytes of the top-level `info` dictionary: the info hash is SHA-1 of the original
// bytes, and re-encoding the decoded value doesn't always reproduce them byte for byte.
export const decodeBencode = (data: Uint8Array): DecodedBencode => {
  let position = 0;
  let infoBytes: Uint8Array | undefined;

  const fail = (reason: string): never => {
    throw new Error(`Invalid bencode at byte ${position}: ${reason}`);
  };

  const readInteger = (terminator: number): number => {
    const end = data.indexOf(terminator, position);
    if (end === -1) return fail('unterminated number');
    const text = textDecoder.decode(data.subarray(position, end));
    if (!/^(0|-?[1-9]\d*)$/.test(text)) return fail(`malformed number "${text}"`);
    const value = Number(text);
    if (!Number.isSafeInteger(value)) return fail('number out of range');
    position = end + 1;
    return value;
  };

  const readBytes = (): Uint8Array => {
    const length = readInteger(COLON);
    if (length < 0 || position + length > data.length) return fail('byte string out of bounds');
    const bytes = data.subarray(position, position + length);
    position += length;
    return bytes;
  };

  const readValue = (depth: number): BencodeValue => {
    if (depth > MAX_DEPTH) return fail('nesting too deep');
    const marker = data[position];
    if (marker === undefined) return fail('unexpected end of data');

    if (marker === INTEGER) {
      position += 1;
      return readInteger(END);
    }

    if (marker === LIST) {
      position += 1;
      const list: BencodeValue[] = [];
      while (data[position] !== END) list.push(readValue(depth + 1));
      position += 1;
      return list;
    }

    if (marker === DICTIONARY) {
      position += 1;
      const dictionary: BencodeDictionary = new Map();
      while (data[position] !== END) {
        const key = textDecoder.decode(readBytes());
        const start = position;
        dictionary.set(key, readValue(depth + 1));
        if (depth === 0 && key === 'info') infoBytes = data.subarray(start, position);
      }
      position += 1;
      return dictionary;
    }

    return readBytes();
  };

  const value = readValue(0);
  if (position !== data.length) fail('trailing data');
  return { value, infoBytes };
};
