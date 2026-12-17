import { Router } from 'express';
import { noStore } from '../../common/middleware/no-store.middleware.ts';
import { throttle } from '../../common/middleware/rate-limit.middleware.ts';
import { requireOrigin } from '../../common/middleware/require-origin.middleware.ts';
import { createAuthController } from './auth.controller.ts';
import { createAuthService, type AuthOptions } from './auth.service.ts';
import { authorize } from './middleware/authorize.middleware.ts';

export function authRouter(options: AuthOptions) {
  const auth = createAuthService(options);
  const controller = createAuthController(auth);
  const router = Router();
  const live = authorize(auth, { live: true });
  const mailLimit = throttle(10);

  router.use(noStore);
  router.use('/auth', requireOrigin(options.origin));

  router.post('/auth/register', mailLimit, controller.register);
  router.post('/auth/verify-email', throttle(30), controller.verifyEmail);
  router.post('/auth/resend-verification', live, mailLimit, controller.resendVerification);
  router.post('/auth/login', throttle(20), controller.login);
  router.post('/auth/refresh', throttle(120), controller.refresh);
  router.post('/auth/logout', controller.logout);
  router.get('/auth/me', authorize(auth), controller.profile);
  router.patch('/auth/me', live, controller.setLanguage);
  router.get(
    '/admin/access',
    authorize(auth, { role: 'administrator', live: true }),
    controller.adminAccess,
  );

  return router;
}
