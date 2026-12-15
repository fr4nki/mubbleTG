import { stdSerializers } from 'pino';

// Bot tokens look like "123456789:AA…" and end up inside request URLs in grammY's error messages.
const TELEGRAM_TOKEN = /\d{5,}:[A-Za-z0-9_-]{30,}/g;

export const serializeError = (error: Error): unknown =>
  JSON.parse(JSON.stringify(stdSerializers.err(error)).replace(TELEGRAM_TOKEN, '[redacted]'));
