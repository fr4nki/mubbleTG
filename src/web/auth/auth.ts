import type { WebAuthDependencies } from '../types.ts';
import { createAuthMiddleware } from './middleware.ts';
import { createAuthRoutes } from './routes.ts';

export const createWebAuth = (dependencies: WebAuthDependencies) => ({
  middleware: createAuthMiddleware(dependencies),
  routes: createAuthRoutes(dependencies),
});
