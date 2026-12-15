import {
  createDelugeClient,
  createQbittorrentClient,
  createTransmissionClient,
} from './adapters/index.ts';
import type { TorrentClient, TorrentClientSettings } from './types.ts';

const createClient = (settings: TorrentClientSettings): TorrentClient => {
  switch (settings.type) {
    case 'transmission':
      return createTransmissionClient(settings);
    case 'qbittorrent':
      return createQbittorrentClient(settings);
    case 'deluge':
      return createDelugeClient(settings);
  }
};

let cached: { key: string; client: TorrentClient } | undefined;

// The same settings get the same client, so its login session is reused: a new login per call
// (the notifier asks every minute) would pile up sessions in qBittorrent and Deluge.
export const createTorrentClient = (settings: TorrentClientSettings): TorrentClient => {
  const key = JSON.stringify(settings);
  if (cached?.key !== key) cached = { key, client: createClient(settings) };
  return cached.client;
};
