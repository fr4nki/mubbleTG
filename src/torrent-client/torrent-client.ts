import { createTransmissionClient } from './adapters/index.ts';
import type { TorrentClient, TorrentClientSettings } from './types.ts';

export const createTorrentClient = (settings: TorrentClientSettings): TorrentClient => {
  switch (settings.type) {
    case 'transmission':
      return createTransmissionClient(settings);
  }
};
