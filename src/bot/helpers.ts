import { InlineKeyboard } from 'grammy';
import type { Document, MaybeInaccessibleMessage, Message } from 'grammy/types';
import { type Destination, destinationTitle } from '../database/index.ts';
import { BOT_TEXTS } from '../telegram/index.ts';
import { TorrentClientError } from '../torrent-client/index.ts';
import {
  CANCEL_DATA,
  DEFAULT_FOLDER_DATA,
  DOWNLOAD_TIMEOUT_MS,
  FOLDER_DATA_PREFIX,
  MOVE_CANCEL_DATA_PREFIX,
  MOVE_DATA_PREFIX,
  MOVE_TO_DATA_PREFIX,
} from './constants.ts';
import type { FileLocation } from './types.ts';

export const folderKeyboard = (destinations: Destination[]): InlineKeyboard => {
  const keyboard = new InlineKeyboard();
  for (const destination of destinations) {
    keyboard.text(destinationTitle(destination), `${FOLDER_DATA_PREFIX}${destination.id}`).row();
  }
  if (destinations.length === 0)
    keyboard.text(BOT_TEXTS.defaultFolderButton, DEFAULT_FOLDER_DATA).row();
  return keyboard.text(BOT_TEXTS.cancelButton, CANCEL_DATA);
};

export const moveKeyboard = (hash: string): InlineKeyboard =>
  new InlineKeyboard().text(BOT_TEXTS.moveButton, `${MOVE_DATA_PREFIX}${hash}`);

export const moveTargetKeyboard = (destinations: Destination[], hash: string): InlineKeyboard => {
  const keyboard = new InlineKeyboard();
  for (const destination of destinations) {
    keyboard
      .text(destinationTitle(destination), `${MOVE_TO_DATA_PREFIX}${destination.id}:${hash}`)
      .row();
  }
  return keyboard.text(BOT_TEXTS.cancelButton, `${MOVE_CANCEL_DATA_PREFIX}${hash}`);
};

export const findMagnet = (text: string): string | undefined => /magnet:\?\S+/i.exec(text)?.[0];

export const isTorrentDocument = (document: Document): boolean =>
  document.mime_type === 'application/x-bittorrent' ||
  (document.file_name?.toLowerCase().endsWith('.torrent') ?? false);

// The torrent is not stored anywhere: the bot's question replies to it, and the button press
// brings that question back together with the message it replied to.
export const originalMessage = (
  message: MaybeInaccessibleMessage | undefined,
): Message['reply_to_message'] =>
  message && 'reply_to_message' in message ? message.reply_to_message : undefined;

export const downloadFile = async (
  { apiRoot, token }: FileLocation,
  filePath: string,
): Promise<Uint8Array> => {
  const response = await fetch(`${apiRoot}/file/bot${token}/${filePath}`, {
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Telegram file download failed with HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
};

export const describeClientError = (error: unknown): string =>
  error instanceof TorrentClientError
    ? BOT_TEXTS.clientErrors[error.kind]
    : BOT_TEXTS.clientErrors.unreachable;
