import type { DestinationLook } from '../destinations/index.ts';

export type HistoryRow = {
  hash: string;
  name: string;
  destination_id: number | null;
  download_dir: string;
  telegram_id: number;
  chat_id: number;
  message_id: number | null;
  reported_error: string | null;
};

// A row of the History page, joined with the folder's and the user's current look.
export type HistoryListRow = {
  id: number;
  hash: string;
  name: string;
  download_dir: string;
  telegram_id: number;
  added_at: string;
  closed_at: string | null;
  outcome: HistoryOutcome | null;
  reported_error: string | null;
  destination_label: string | null;
  destination_icon: string | null;
  user_name: string | null;
};

export type NewHistoryEntry = {
  hash: string;
  name: string;
  destinationId: number | undefined;
  downloadDir: string;
  telegramId: number;
  chatId: number;
  // The bot message "✅ name → folder"; later notifications reply to it.
  messageId: number | undefined;
};

// A torrent the notifier still watches: not finished and not removed from the client yet.
export type OpenHistoryEntry = NewHistoryEntry & {
  reportedError: string | undefined;
};

export type HistoryOutcome = 'downloaded' | 'removed';

export type HistoryEntry = {
  id: number;
  hash: string;
  name: string;
  // Missing when the folder is no longer configured, or the torrent went to the client's default one.
  destination: DestinationLook | undefined;
  downloadDir: string;
  telegramId: number;
  // Missing when the user was removed from Telegram users.
  userName: string | undefined;
  addedAt: string;
  closedAt: string | undefined;
  // Missing while the torrent is open.
  outcome: HistoryOutcome | undefined;
  reportedError: string | undefined;
};

export type HistoryPageQuery = {
  // Only entries older than this one: the last entry of the previous page.
  before?: number;
  limit: number;
};

export type HistoryLocation = {
  destinationId: number | undefined;
  downloadDir: string;
};

export type HistoryRepository = {
  record(entry: NewHistoryEntry): void;
  updateLocation(hash: string, location: HistoryLocation): void;
  // A magnet link's real name arrives with its metadata, after the entry was recorded.
  rename(hash: string, name: string): void;
  open(): OpenHistoryEntry[];
  close(hash: string, outcome: HistoryOutcome): void;
  setReportedError(hash: string, error: string | undefined): void;
  // Newest first.
  list(query: HistoryPageQuery): HistoryEntry[];
  find(ids: number[]): HistoryEntry[];
  count(): number;
  // Entries that keep the newest `keep` and every open one would remove.
  countPrunable(keep: number): number;
  prune(keep: number): number;
};
