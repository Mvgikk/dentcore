import { Router } from 'express';
import { noStore } from '../../common/middleware/no-store.middleware.ts';
import { throttle } from '../../common/middleware/rate-limit.middleware.ts';
import { requireOrigin } from '../../common/middleware/require-origin.middleware.ts';
import type { UsersServiceInstance } from '../users/services/users.service.ts';
import { createUsersController } from '../users/users.controller.ts';
import { AccountConstants } from '../users/users.constants.ts';
import { AuthRateLimitConstants } from './auth.constants.ts';
import { createAuthController } from './auth.controller.ts';
import { authorize } from './middleware/authorize.middleware.ts';
import type { AuthServiceInstance } from './services/auth.service.ts';

export function authRouter(auth: AuthServiceInstance, users: UsersServiceInstance, origin: string) {
  const usersController = createUsersController(users);
  const controller = createAuthController(auth);
  const router = Router();
  const live = authorize(auth, { live: true });
  const mailLimit = throttle(AuthRateLimitConstants.VERIFICATION_EMAILS);

  router.use(noStore);
  router.use('/auth', requireOrigin(origin));

  router.post('/auth/register', mailLimit, controller.register);
  router.post(
    '/auth/verify-email',
    throttle(AuthRateLimitConstants.VERIFY_EMAIL),
    controller.verifyEmail,
  );
  router.post('/auth/resend-verification', live, mailLimit, controller.resendVerification);
  router.post('/auth/login', throttle(AuthRateLimitConstants.LOGIN), controller.login);
  router.post('/auth/refresh', throttle(AuthRateLimitConstants.REFRESH), controller.refresh);
  router.post('/auth/logout', controller.logout);
  router.get('/auth/me', authorize(auth), usersController.profile);
  router.patch('/auth/me', live, usersController.setLanguage);
  router.get(
    '/admin/access',
    authorize(auth, { role: AccountConstants.ADMIN_ROLE, live: true }),
    controller.adminAccess,
  );

  return router;
}
