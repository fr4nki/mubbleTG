export const DEFAULT_API_ROOT = 'https://api.telegram.org';

// Bot API refuses to let bots download bigger files.
export const MAX_FILE_SIZE = 20 * 1024 * 1024;

export const DOWNLOAD_TIMEOUT_MS = 30_000;

// Marks torrents added through the bot, so they are easy to tell apart in the torrent client.
export const TORRENT_LABEL = 'mubble';

export const FOLDER_DATA_PREFIX = 'folder:';
export const DEFAULT_FOLDER_DATA = 'default';
export const CANCEL_DATA = 'cancel';

// Moving carries the info hash itself: 40 hex characters still fit Telegram's 64-byte limit.
export const MOVE_DATA_PREFIX = 'move:';
export const MOVE_TO_DATA_PREFIX = 'moveto:';
export const MOVE_CANCEL_DATA_PREFIX = 'movecancel:';

export const MOVE_MENU_TTL_MS = 5 * 60_000;
