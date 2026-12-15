import { Composer, type Context } from 'grammy';
import { destinationTitle } from '../../database/index.ts';
import { BOT_TEXTS } from '../../telegram/index.ts';
import {
  type AddResult,
  InvalidTorrentSourceError,
  sourceFromFile,
  sourceFromMagnet,
  type TorrentSource,
} from '../../torrent-client/index.ts';
import {
  CANCEL_DATA,
  DEFAULT_FOLDER_DATA,
  FOLDER_DATA_PREFIX,
  TORRENT_LABEL,
} from '../constants.ts';
import { actualDownloadDir, loadFolderChoice } from '../folders.ts';
import {
  describeClientError,
  downloadFile,
  findMagnet,
  folderKeyboard,
  moveKeyboard,
  originalMessage,
} from '../helpers.ts';
import type { BotDependencies, FileLocation } from '../types.ts';

// Either a configured folder by id or the client's default folder.
const FOLDER_DATA = new RegExp(`^(?:${FOLDER_DATA_PREFIX}(\\d+)|${DEFAULT_FOLDER_DATA})$`);

export const createChooseFolderHandler = (deps: BotDependencies & FileLocation) => {
  const composer = new Composer();

  const readSource = async (
    ctx: Context,
    original: NonNullable<ReturnType<typeof originalMessage>>,
  ): Promise<TorrentSource> => {
    if (original.document) {
      const file = await ctx.api.getFile(original.document.file_id);
      if (!file.file_path) throw new Error('Telegram returned no file path');
      return sourceFromFile(await downloadFile(deps, file.file_path));
    }
    const magnet = original.text && findMagnet(original.text);
    if (magnet) return sourceFromMagnet(magnet);
    throw new InvalidTorrentSourceError('The original message has no torrent');
  };

  composer.callbackQuery(CANCEL_DATA, async (ctx) => {
    await ctx.editMessageText(BOT_TEXTS.cancelled);
    await ctx.answerCallbackQuery();
  });

  composer.callbackQuery(FOLDER_DATA, async (ctx) => {
    const original = originalMessage(ctx.callbackQuery.message);
    if (!original) {
      await ctx.editMessageText(BOT_TEXTS.originalGone);
      return ctx.answerCallbackQuery();
    }

    const clientSettings = deps.settings.get().torrentClient;
    if (!clientSettings) {
      return ctx.answerCallbackQuery({ text: BOT_TEXTS.clientNotConfigured, show_alert: true });
    }
    const client = deps.createTorrentClient(clientSettings);

    // The folder may have left DESTINATIONS or the disk since the buttons were shown.
    const id = ctx.match[1];
    const destination = id === undefined ? undefined : deps.destinations.get(Number(id));
    if (id !== undefined) {
      let available: boolean;
      try {
        available = destination !== undefined && (await client.directoryExists(destination.path));
      } catch (error) {
        deps.logger.warn({ err: error }, 'Could not check a download folder');
        const text = BOT_TEXTS.clientFailed(describeClientError(error));
        return ctx.answerCallbackQuery({ text, show_alert: true });
      }
      if (!available) {
        const choice = await loadFolderChoice(deps);
        if (choice.ok) {
          await ctx.editMessageReplyMarkup({ reply_markup: folderKeyboard(choice.folders) });
        } else {
          await ctx.editMessageText(choice.text);
        }
        return ctx.answerCallbackQuery({ text: BOT_TEXTS.folderGone, show_alert: true });
      }
    }

    let source: TorrentSource;
    try {
      source = await readSource(ctx, original);
    } catch (error) {
      if (error instanceof InvalidTorrentSourceError) {
        await ctx.editMessageText(BOT_TEXTS.invalidTorrent);
        return ctx.answerCallbackQuery();
      }
      deps.logger.warn({ err: error }, 'Could not download a torrent file from Telegram');
      return ctx.answerCallbackQuery({ text: BOT_TEXTS.downloadFailed, show_alert: true });
    }

    // On failure the buttons stay, so the same press can simply be repeated.
    let result: AddResult;
    try {
      result = await client.add(source, {
        ...(destination && { downloadDir: destination.path }),
        label: TORRENT_LABEL,
      });
    } catch (error) {
      deps.logger.warn({ err: error }, 'Could not add a torrent');
      const text = BOT_TEXTS.clientFailed(describeClientError(error));
      return ctx.answerCallbackQuery({ text, show_alert: true });
    }

    if (result.duplicate) {
      await ctx.editMessageText(BOT_TEXTS.duplicate(result.name), {
        reply_markup: moveKeyboard(result.hash),
      });
    } else {
      const downloadDir =
        destination?.path ?? (await actualDownloadDir(client, result.hash, deps.logger));
      deps.history.record({
        hash: result.hash,
        name: result.name,
        destinationId: destination?.id,
        downloadDir,
        telegramId: ctx.from.id,
        chatId: ctx.chatId ?? ctx.from.id,
        messageId: ctx.callbackQuery.message?.message_id,
      });
      deps.logger.info(
        { hash: result.hash, name: result.name, path: downloadDir, telegramId: ctx.from.id },
        'Torrent added',
      );
      const folder = destination ? destinationTitle(destination) : BOT_TEXTS.defaultFolderButton;
      await ctx.editMessageText(BOT_TEXTS.added(result.name, folder), {
        reply_markup: moveKeyboard(result.hash),
      });
    }
    return ctx.answerCallbackQuery();
  });

  return composer;
};
