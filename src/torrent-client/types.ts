import type { z } from 'zod';
import type { TorrentClientSettingsSchema } from './schema.ts';

export type TorrentClientSettings = z.infer<typeof TorrentClientSettingsSchema>;

export type TorrentClientType = TorrentClientSettings['type'];

export type TorrentSource =
  // size: bytes of all files, known from a .torrent but not from a magnet link.
  | { kind: 'file'; data: Uint8Array; infoHash: string; name: string; size: number }
  | { kind: 'magnet'; uri: string; infoHash: string; name?: string };

export type AddOptions = {
  // Without it the torrent goes to the client's own default folder.
  downloadDir?: string;
  label?: string;
};

export type AddResult = {
  hash: string;
  name: string;
  duplicate: boolean;
};

export type TorrentState = 'stopped' | 'checking' | 'queued' | 'downloading' | 'seeding' | 'error';

export type TorrentStatus = {
  hash: string;
  name: string;
  state: TorrentState;
  // Fraction from 0 to 1, not percent.
  progress: number;
  // Bytes per second.
  downloadSpeed: number;
  // Seconds until done; undefined when the client can't tell (no peers, not downloading).
  eta: number | undefined;
  downloadDir: string;
  errorMessage: string | undefined;
};

export type DirectoryCheck = {
  exists: boolean;
  // Bytes; undefined when the client doesn't report it (qBittorrent can't for an arbitrary folder).
  freeSpace: number | undefined;
};

export type ClientInfo = {
  client: string;
  version: string;
};

export type TorrentClient = {
  getInfo(): Promise<ClientInfo>;
  add(source: TorrentSource, options: AddOptions): Promise<AddResult>;
  move(hash: string, downloadDir: string): Promise<void>;
  getTorrents(hashes: string[]): Promise<TorrentStatus[]>;
  // Checked by the client itself: it is the one writing there, from its own filesystem.
  checkDirectory(path: string): Promise<DirectoryCheck>;
};

export type TorrentClientErrorKind = 'unreachable' | 'unauthorized' | 'rejected' | 'unsupported';
