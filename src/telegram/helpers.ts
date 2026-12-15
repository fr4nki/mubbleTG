import { Api } from 'grammy';
import type { ApiOptions } from './types.ts';

const TIMEOUT_SECONDS = 10;

export const createApi = (token: string, options: ApiOptions): Api =>
  new Api(token, {
    timeoutSeconds: TIMEOUT_SECONDS,
    ...(options.apiRoot && { apiRoot: options.apiRoot }),
  });
