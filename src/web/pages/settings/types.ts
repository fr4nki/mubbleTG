import type { TorrentClientSettings } from '../../../torrent-client/index.ts';

export type TorrentClientFormValues = {
  type: TorrentClientSettings['type'];
  url: string;
  username: string;
};

export type SettingsPageState = {
  notice?: string;
  telegram: {
    tokenMask?: string;
    error?: string;
  };
  torrentClient: {
    // The stored address; the form values may hold a rejected one instead.
    savedUrl?: string;
    values: TorrentClientFormValues;
    hasPassword: boolean;
    error?: string;
  };
};

export type ConnectionStatus =
  | { state: 'not-configured' }
  | { state: 'connected'; details: string }
  | { state: 'error'; message: string };
