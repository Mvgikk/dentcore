import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../../common/errors/api.error.ts';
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

function throttle(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Try again later.')),
  });
}

export function authRouter(options: AuthOptions) {
  const auth = createAuthService(options);
  const controller = createAuthController(auth);
  const router = Router();
  const live = authorize(auth, { live: true });
  const mailLimit = throttle(10);

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use('/auth', (req, _res, next) => {
    if (req.method !== 'GET' && req.get('Origin') !== options.origin) {
      throw new ApiError(403, 'INVALID_ORIGIN', 'Expected the DentCore frontend origin.');
    }
    next();
  });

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
