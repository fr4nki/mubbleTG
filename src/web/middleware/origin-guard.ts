import type { MiddlewareHandler } from 'hono';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// CSRF protection: browsers always send Origin on POST, and a page on another site can't fake it.
export const createOriginGuard =
  (publicOrigin: string): MiddlewareHandler =>
  async (c, next) => {
    if (SAFE_METHODS.has(c.req.method) || c.req.header('Origin') === publicOrigin) {
      return next();
    }
    return c.text('Forbidden', 403);
  };
