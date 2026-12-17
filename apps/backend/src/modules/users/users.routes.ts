import { Router, type RequestHandler } from 'express';
import { noStore } from '../../common/middleware/no-store.middleware.ts';
import { requireOrigin } from '../../common/middleware/require-origin.middleware.ts';
import type { UsersServiceInstance } from './services/users.service.ts';
import { createUsersController } from './users.controller.ts';

interface UsersRouterOptions {
  origin: string;
  requireAccess: RequestHandler;
  requireLiveSession: RequestHandler;
}

export function usersRouter(users: UsersServiceInstance, options: UsersRouterOptions) {
  const controller = createUsersController(users);
  const router = Router();

  router.use('/users', noStore, requireOrigin(options.origin));
  router.get('/users/me', options.requireAccess, controller.profile);
  router.patch('/users/me', options.requireLiveSession, controller.setLanguage);

  return router;
}
