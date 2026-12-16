import type { z } from 'zod';
import type { TorrentClientType } from '../../../torrent-client/index.ts';
import type { TorrentClientFormSchema } from './schema.ts';

export type TorrentClientFormValues = {
  type: TorrentClientType;
  url: string;
  username: string;
};

export type TorrentClientForm = z.infer<typeof TorrentClientFormSchema>;

export type ConnectionsPageState = {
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
    hasApiKey: boolean;
    error?: string;
  };
};

export type ConnectionStatus =
  | { state: 'not-configured' }
  | { state: 'connected'; details: string }
  | { state: 'error'; message: string };
