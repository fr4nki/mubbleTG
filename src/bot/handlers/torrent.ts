import { Composer, type Context } from 'grammy';
import { BOT_TEXTS } from '../../telegram/index.ts';
import {
  InvalidTorrentSourceError,
  sourceFromFile,
  sourceFromMagnet,
} from '../../torrent-client/index.ts';
import { MAX_FILE_SIZE } from '../constants.ts';
import { choicePrompt, loadFolderChoice } from '../folders.ts';
import {
  fetchTelegramFile,
  findMagnet,
  folderKeyboard,
  isTorrentDocument,
  sizeOf,
} from '../helpers.ts';
import type { BotDependencies, FileLocation } from '../types.ts';

// A .torrent file is read here only for its size and fetched again once a folder is chosen, so the
// bot keeps nothing between the two messages.
export const createTorrentHandler = (deps: BotDependencies & FileLocation) => {
  const composer = new Composer();

  const offerFolders = async (ctx: Context, messageId: number, size?: number) => {
    const choice = await loadFolderChoice(deps);
    if (!choice.ok) return ctx.reply(choice.text);
    return ctx.reply(choicePrompt(choice.folders, size), {
      reply_parameters: { message_id: messageId },
      reply_markup: folderKeyboard(choice.folders, size),
    });
  };

  composer.on('message:document', async (ctx) => {
    const { document, message_id } = ctx.message;
    if (!isTorrentDocument(document)) return ctx.reply(BOT_TEXTS.notATorrent);
    if ((document.file_size ?? 0) > MAX_FILE_SIZE) return ctx.reply(BOT_TEXTS.fileTooBig);
    let size: number | undefined;
    try {
      size = sizeOf(sourceFromFile(await fetchTelegramFile(ctx.api, document.file_id, deps)));
    } catch (error) {
      if (error instanceof InvalidTorrentSourceError) return ctx.reply(BOT_TEXTS.invalidTorrent);
      deps.logger.warn({ err: error }, 'Could not download a torrent file from Telegram');
      return ctx.reply(BOT_TEXTS.downloadFailed);
    }
    return offerFolders(ctx, message_id, size);
  });

  composer.on('message:text', (ctx) => {
    const magnet = findMagnet(ctx.message.text);
    if (!magnet) return ctx.reply(BOT_TEXTS.help);
    try {
      sourceFromMagnet(magnet);
    } catch (error) {
      if (error instanceof InvalidTorrentSourceError) return ctx.reply(BOT_TEXTS.invalidMagnet);
      throw error;
    }
    return offerFolders(ctx, ctx.message.message_id);
  });

  composer.on('message', (ctx) => ctx.reply(BOT_TEXTS.help));

  return composer;
};
