import { GrammyError } from 'grammy';
import { createApi } from './helpers.ts';
import type {
  ApiOptions,
  BotInfoResult,
  EditMessageOptions,
  EditMessageResult,
  SendMessageOptions,
  SendMessageResult,
} from './types.ts';

// Telegram answers 401/404 for a wrong token; anything else (5xx, network) says nothing about the token.
const TOKEN_REJECTED_CODES = new Set([401, 404]);

export const getBotInfo = async (
  token: string,
  options: ApiOptions = {},
): Promise<BotInfoResult> => {
  try {
    const me = await createApi(token, options).getMe();
    return { ok: true, username: me.username ?? me.first_name };
  } catch (error) {
    const rejected = error instanceof GrammyError && TOKEN_REJECTED_CODES.has(error.error_code);
    return { ok: false, reason: rejected ? 'invalid' : 'unreachable' };
  }
};

// Bots cannot write first: Telegram answers 400 "chat not found" to users who never started the bot
// and 403 to users who blocked it.
const isNotStarted = (error: GrammyError) =>
  error.error_code === 403 ||
  (error.error_code === 400 && /chat not found/i.test(error.description));

export const sendMessage = async (
  token: string,
  chatId: number,
  text: string,
  options: SendMessageOptions = {},
): Promise<SendMessageResult> => {
  const { replyTo } = options;
  try {
    await createApi(token, options).sendMessage(chatId, text, {
      ...(replyTo !== undefined && {
        reply_parameters: { message_id: replyTo, allow_sending_without_reply: true },
      }),
    });
    return { ok: true };
  } catch (error) {
    if (!(error instanceof GrammyError)) return { ok: false, reason: 'unreachable' };
    if (isNotStarted(error)) return { ok: false, reason: 'not-started' };
    const rejected = TOKEN_REJECTED_CODES.has(error.error_code);
    return { ok: false, reason: rejected ? 'invalid-token' : 'unreachable' };
  }
};

export const editMessageText = async (
  token: string,
  chatId: number,
  messageId: number,
  text: string,
  options: EditMessageOptions = {},
): Promise<EditMessageResult> => {
  const { replyMarkup } = options;
  try {
    await createApi(token, options).editMessageText(chatId, messageId, text, {
      ...(replyMarkup && { reply_markup: replyMarkup }),
    });
    return { ok: true };
  } catch (error) {
    if (!(error instanceof GrammyError)) return { ok: false, reason: 'unreachable' };
    if (/message is not modified/i.test(error.description))
      return { ok: false, reason: 'unchanged' };
    if (TOKEN_REJECTED_CODES.has(error.error_code)) return { ok: false, reason: 'invalid-token' };
    if (error.error_code === 400 || error.error_code === 403) return { ok: false, reason: 'gone' };
    return { ok: false, reason: 'unreachable' };
  }
};
