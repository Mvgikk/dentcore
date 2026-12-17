import { Router, type RequestHandler } from 'express';
import { ApiError } from '../../common/errors/api.error.ts';
import { noStore } from '../../common/middleware/no-store.middleware.ts';
import { throttle } from '../../common/middleware/rate-limit.middleware.ts';
import { requireOrigin } from '../../common/middleware/require-origin.middleware.ts';
import { createAuthController } from './auth.controller.ts';
import { createAuthService, type AuthOptions, type AuthService } from './auth.service.ts';
import { unauthorized, type Identity } from './tokens.ts';

export function authorize(
  auth: AuthService,
  permissions: { role?: Identity['role']; live?: boolean } = {},
): RequestHandler {
  return async (req, res, next) => {
    const bearer = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') ?? '');
    if (!bearer?.[1]) throw unauthorized();
    const identity = await auth.verifyAccess(bearer[1]);
    if (permissions.role && identity.role !== permissions.role) {
      throw new ApiError(403, 'FORBIDDEN', 'Insufficient permissions.');
    }
    if (permissions.live) await auth.requireLiveSession(identity);
    res.locals.identity = identity;
    next();
  };
}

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
