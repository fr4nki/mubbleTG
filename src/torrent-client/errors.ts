import type { TorrentClientErrorKind } from './types.ts';

export class TorrentClientError extends Error {
  readonly kind: TorrentClientErrorKind;

  constructor(kind: TorrentClientErrorKind, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'TorrentClientError';
    this.kind = kind;
  }
}
