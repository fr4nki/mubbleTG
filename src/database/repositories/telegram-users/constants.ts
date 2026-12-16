// The web form takes names up to this long, so a name taken from Telegram is cut to fit.
export const MAX_TELEGRAM_USER_NAME_LENGTH = 64;

// Someone could fill the queue from many accounts; past this, new requests are not recorded.
export const MAX_WAITING_REQUESTS = 1000;
