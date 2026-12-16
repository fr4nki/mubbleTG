import { Composer } from 'grammy';
import { destinationTitle } from '../../database/index.ts';
import { BOT_TEXTS } from '../../telegram/index.ts';
import type { TorrentClient } from '../../torrent-client/index.ts';
import { MOVE_CANCEL_DATA_PREFIX, MOVE_DATA_PREFIX, MOVE_TO_DATA_PREFIX } from '../constants.ts';
import { loadFolderChoice } from '../folders.ts';
import { describeClientError, moveKeyboard, moveTargetKeyboard } from '../helpers.ts';
import type { BotDependencies } from '../types.ts';

const HASH = '([0-9a-f]{40})';
const MOVE_DATA = new RegExp(`^${MOVE_DATA_PREFIX}${HASH}$`);
const MOVE_TO_DATA = new RegExp(`^${MOVE_TO_DATA_PREFIX}(\\d+):${HASH}$`);
const MOVE_CANCEL_DATA = new RegExp(`^${MOVE_CANCEL_DATA_PREFIX}${HASH}$`);

// The message text stays as it is while choosing: only its buttons change.
export const createMoveHandler = (deps: BotDependencies) => {
  const composer = new Composer();

  const clientOrNull = (): TorrentClient | undefined => {
    const clientSettings = deps.settings.get().torrentClient;
    return clientSettings && deps.createTorrentClient(clientSettings);
  };

  composer.callbackQuery(MOVE_DATA, async (ctx) => {
    const hash = ctx.match[1] ?? '';
    const choice = await loadFolderChoice(deps);
    if (!choice.ok) return ctx.answerCallbackQuery({ text: choice.text, show_alert: true });
    if (choice.folders.length === 0) {
      return ctx.answerCallbackQuery({ text: BOT_TEXTS.noFoldersToMove, show_alert: true });
    }
    deps.moveMenus.open(hash);
    await ctx.editMessageReplyMarkup({ reply_markup: moveTargetKeyboard(choice.folders, hash) });
    return ctx.answerCallbackQuery();
  });

  composer.callbackQuery(MOVE_CANCEL_DATA, async (ctx) => {
    const hash = ctx.match[1] ?? '';
    deps.moveMenus.close(hash);
    await ctx.editMessageReplyMarkup({ reply_markup: moveKeyboard(hash) });
    return ctx.answerCallbackQuery();
  });

  composer.callbackQuery(MOVE_TO_DATA, async (ctx) => {
    const hash = ctx.match[2] ?? '';
    const client = clientOrNull();
    if (!client) {
      return ctx.answerCallbackQuery({ text: BOT_TEXTS.clientNotConfigured, show_alert: true });
    }

    const destination = deps.destinations.get(Number(ctx.match[1]));
    try {
      const available =
        destination !== undefined && (await client.checkDirectory(destination.path)).exists;
      if (!destination || !available) {
        const choice = await loadFolderChoice(deps);
        const folders = choice.ok ? choice.folders : [];
        await ctx.editMessageReplyMarkup({ reply_markup: moveTargetKeyboard(folders, hash) });
        return ctx.answerCallbackQuery({ text: BOT_TEXTS.folderGone, show_alert: true });
      }

      // Transmission silently ignores unknown hashes, so the torrent is looked up first.
      const [torrent] = await client.getTorrents([hash]);
      if (!torrent) {
        deps.moveMenus.close(hash);
        await ctx.editMessageText(BOT_TEXTS.torrentGone);
        return ctx.answerCallbackQuery();
      }

      await client.move(hash, destination.path);
      deps.moveMenus.close(hash);
      deps.history.updateLocation(hash, {
        destinationId: destination.id,
        downloadDir: destination.path,
      });
      deps.logger.info({ hash, name: torrent.name, path: destination.path }, 'Torrent moved');
      await ctx.editMessageText(BOT_TEXTS.added(torrent.name, destinationTitle(destination)), {
        reply_markup: moveKeyboard(hash),
      });
      return ctx.answerCallbackQuery();
    } catch (error) {
      deps.logger.warn({ err: error, hash }, 'Could not move a torrent');
      const text = BOT_TEXTS.clientFailed(describeClientError(error));
      return ctx.answerCallbackQuery({ text, show_alert: true });
    }
  });

  return composer;
};
