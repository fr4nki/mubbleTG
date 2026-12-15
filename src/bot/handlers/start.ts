import { Composer } from 'grammy';
import { BOT_TEXTS } from '../../telegram/index.ts';

export const createStartHandler = () => {
  const composer = new Composer();
  composer.command('start', (ctx) => ctx.reply(BOT_TEXTS.start));
  return composer;
};
