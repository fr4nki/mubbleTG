import { Composer, type Context } from 'grammy';
import { BOT_TEXTS } from '../../telegram/index.ts';
import { InvalidTorrentSourceError, sourceFromMagnet } from '../../torrent-client/index.ts';
import { MAX_FILE_SIZE } from '../constants.ts';
import { choicePrompt, loadFolderChoice } from '../folders.ts';
import { findMagnet, folderKeyboard, isTorrentDocument } from '../helpers.ts';
import type { BotDependencies } from '../types.ts';

// Nothing is downloaded here: the file is fetched only after a folder is chosen.
export const createTorrentHandler = (deps: BotDependencies) => {
  const composer = new Composer();

  const offerFolders = async (ctx: Context, messageId: number) => {
    const choice = await loadFolderChoice(deps);
    if (!choice.ok) return ctx.reply(choice.text);
    return ctx.reply(choicePrompt(choice.folders), {
      reply_parameters: { message_id: messageId },
      reply_markup: folderKeyboard(choice.folders),
    });
  };

  composer.on('message:document', (ctx) => {
    const { document, message_id } = ctx.message;
    if (!isTorrentDocument(document)) return ctx.reply(BOT_TEXTS.notATorrent);
    if ((document.file_size ?? 0) > MAX_FILE_SIZE) return ctx.reply(BOT_TEXTS.fileTooBig);
    return offerFolders(ctx, message_id);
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
