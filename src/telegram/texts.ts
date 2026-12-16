// Every message the bot sends, in one place, so the wording can be changed without touching the logic.
export const BOT_TEXTS = {
  accessGranted:
    "You've been given access to mubbleTG. Send me a .torrent file or a magnet link, and I'll ask which folder to download it to.",
  start:
    "Hi! Send me a .torrent file or a magnet link, and I'll ask which folder to download it to.",
  help: 'Send me a .torrent file or a magnet link.',
  notATorrent: "That's not a .torrent file. Send me a .torrent file or a magnet link.",
  fileTooBig: 'This file is too big: Telegram lets bots download files only up to 20 MB.',
  invalidMagnet: 'This magnet link has no BitTorrent info hash (xt=urn:btih:…), so I can’t add it.',
  noFoldersUseDefault:
    "None of the download folders exist right now. Download to the torrent client's default folder?",
  defaultFolderButton: 'Default folder',
  foldersUnavailable: (reason: string) =>
    `I can't check the download folders: ${reason}. Try again later.`,
  chooseFolder: 'Where should I download it?',
  torrentSize: (size: string) => `Size: ${size}`,
  // ⚠️ marks a folder with less free space than the torrent needs; it can still be chosen.
  folderButton: (title: string, freeSpace: string | undefined, fits: boolean) =>
    `${fits ? '' : '⚠️ '}${title}${freeSpace === undefined ? '' : ` · ${freeSpace} free`}`,
  cancelButton: 'Cancel',
  cancelled: 'Cancelled.',
  moveButton: 'Move',
  noFoldersToMove: 'There are no download folders to move it to.',
  torrentGone: 'This torrent is no longer in the torrent client.',
  folderGone: 'This folder is no longer available. Pick another one.',
  originalGone: "I can't find your original message anymore. Send the torrent again.",
  invalidTorrent: "This file isn't a valid torrent, so I can't add it.",
  downloadFailed: "I couldn't download the file from Telegram. Try again.",
  clientNotConfigured: "The torrent client isn't set up yet. Ask the admin to configure it.",
  clientFailed: (reason: string) => `Couldn't add the torrent: ${reason}. Try again.`,
  clientErrors: {
    unreachable: 'the torrent client is unreachable',
    unauthorized: 'the torrent client rejected the login',
    unsupported: 'this version of the torrent client is not supported',
    rejected: 'the torrent client refused it',
  },
  added: (name: string, folder: string) => `✅ ${name}\n→ ${folder}`,
  // The last line of the "added" message while the torrent downloads; speed and time when known.
  progress: {
    downloading: (percent: string, speed?: string, eta?: string) =>
      [`⏳ ${percent}`, speed && `${speed}/s`, eta && `~${eta}`].filter(Boolean).join(' · '),
    queued: (percent: string) => `🕒 Queued · ${percent}`,
    stopped: (percent: string) => `⏸ Paused · ${percent}`,
    checking: (percent: string) => `🔍 Checking · ${percent}`,
    error: (percent: string) => `⚠️ Error · ${percent}`,
  },
  duplicate: (name: string) => `Already in the torrent client: ${name}`,
  // Replies to the "✅ name → folder" message, so the name and folder aren't repeated.
  downloaded: '🎉 Downloaded',
  torrentFailed: (error: string) => `⚠️ Download problem\n${error}`,
  torrentRemoved: '🗑 Removed from the torrent client before it finished',
};
