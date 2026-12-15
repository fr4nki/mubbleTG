export type BotInfoResult =
  { ok: true; username: string } | { ok: false; reason: 'invalid' | 'unreachable' };

export type SendMessageResult =
  { ok: true } | { ok: false; reason: 'not-started' | 'invalid-token' | 'unreachable' };

export type ApiOptions = {
  apiRoot?: string;
};

export type SendMessageOptions = ApiOptions & {
  // Sent as a plain message if the replied-to message is gone.
  replyTo?: number;
};
