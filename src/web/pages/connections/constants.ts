import type { TorrentClientType } from '../../../torrent-client/index.ts';

export const CLIENT_LABELS: Record<TorrentClientType, string> = {
  transmission: 'Transmission',
  qbittorrent: 'qBittorrent',
  deluge: 'Deluge',
};

export const CLIENT_TYPES = Object.keys(CLIENT_LABELS) as [
  TorrentClientType,
  ...TorrentClientType[],
];

export const CLIENT_URL_EXAMPLES: Record<TorrentClientType, string> = {
  transmission: 'http://transmission:9091/transmission/rpc',
  qbittorrent: 'http://qbittorrent:8080/api/v2',
  deluge: 'http://deluge:8112/json',
};

// The clients that use each optional login field; the password is used by all of them.
export const LOGIN_FIELD_CLIENTS: Record<'username' | 'apiKey', TorrentClientType[]> = {
  username: ['transmission', 'qbittorrent'],
  apiKey: ['qbittorrent'],
};

export const KEEP_SECRET_PLACEHOLDER = 'leave empty to keep the current one';
