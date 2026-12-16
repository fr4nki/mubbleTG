export { MIN_CLIENT_VERSIONS } from './constants.ts';
export { TorrentClientError } from './errors.ts';
export { TorrentClientSettingsSchema } from './schema.ts';
export { InvalidTorrentSourceError, sourceFromFile, sourceFromMagnet } from './source/index.ts';
export { createTorrentClient } from './torrent-client.ts';
export type {
  AddOptions,
  AddResult,
  ClientInfo,
  DirectoryCheck,
  TorrentClient,
  TorrentClientErrorKind,
  TorrentClientSettings,
  TorrentClientType,
  TorrentSource,
  TorrentState,
  TorrentStatus,
} from './types.ts';
