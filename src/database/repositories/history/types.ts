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

export type HistoryLocation = {
  destinationId: number | undefined;
  downloadDir: string;
};

export type HistoryRepository = {
  record(entry: NewHistoryEntry): void;
  updateLocation(hash: string, location: HistoryLocation): void;
  open(): OpenHistoryEntry[];
  close(hash: string): void;
  setReportedError(hash: string, error: string | undefined): void;
};
