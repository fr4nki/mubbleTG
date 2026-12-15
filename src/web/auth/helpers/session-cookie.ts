import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

const cookieName = (secure: boolean) => (secure ? '__Host-mubble_session' : 'mubble_session');

export const readSessionCookie = (c: Context, secure: boolean): string | undefined =>
  getCookie(c, cookieName(secure));

export const setSessionCookie = (c: Context, token: string, expiresAt: Date, secure: boolean) => {
  setCookie(c, cookieName(secure), token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure,
    expires: expiresAt,
  });
};

export const clearSessionCookie = (c: Context, secure: boolean) => {
  deleteCookie(c, cookieName(secure), { path: '/', secure });
};
