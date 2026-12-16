import type { InlineKeyboardMarkup } from 'grammy/types';

export type BotInfoResult =
  { ok: true; username: string } | { ok: false; reason: 'invalid' | 'unreachable' };

export type SendMessageResult =
  { ok: true } | { ok: false; reason: 'not-started' | 'invalid-token' | 'unreachable' };

export type ApiOptions = {
  apiRoot?: string;
};

// "unchanged": the text was already the same, which Telegram treats as an error.
// "gone": the message was deleted or can no longer be edited.
export type EditMessageResult =
  { ok: true } | { ok: false; reason: 'unchanged' | 'gone' | 'invalid-token' | 'unreachable' };

export type EditMessageOptions = ApiOptions & {
  replyMarkup?: InlineKeyboardMarkup;
};

export type SendMessageOptions = ApiOptions & {
  // Sent as a plain message if the replied-to message is gone.
  replyTo?: number;
};
