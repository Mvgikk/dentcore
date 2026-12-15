import { parseCookie } from 'cookie';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../../errors.ts';
import { login, preferences, registration, verification } from './schemas.ts';
import { createAuthService, type AuthOptions, type AuthService } from './service.ts';
import { unauthorized, type Identity } from './tokens.ts';

const cookieName = '__Host-dentcore';
const cookieOptions = { secure: true, httpOnly: true, sameSite: 'strict', path: '/' } as const;

function refreshCookie(req: Request) {
  return parseCookie(req.headers.cookie ?? '')[cookieName];
}

function issue(res: Response, session: Awaited<ReturnType<AuthService['login']>>) {
  res.cookie(cookieName, session.refreshToken, { ...cookieOptions, expires: session.expiresAt });
  res.json({ data: { accessToken: session.accessToken } });
}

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
  router.post('/auth/register', mailLimit, async (req, res) => {
    await auth.register(registration.parse(req.body));
    res.status(201).json({ data: { emailVerified: false } });
  });
  router.post('/auth/verify-email', throttle(30), async (req, res) => {
    await auth.verifyEmail(verification.parse(req.body).token);
    res.sendStatus(204);
  });
  router.post('/auth/resend-verification', live, mailLimit, async (_req, res) => {
    await auth.resend(res.locals.identity.sub);
    res.sendStatus(204);
  });
  router.post('/auth/login', throttle(20), async (req, res) => {
    issue(res, await auth.login(login.parse(req.body), req.get('User-Agent') ?? ''));
  });
  router.post('/auth/refresh', throttle(120), async (req, res) => {
    const token = refreshCookie(req);
    if (!token) throw unauthorized();
    issue(res, await auth.refresh(token));
  });
  router.post('/auth/logout', async (req, res) => {
    const token = refreshCookie(req);
    if (token) await auth.logout(token);
    res.clearCookie(cookieName, cookieOptions).sendStatus(204);
  });
  router.get('/auth/me', authorize(auth), async (_req, res) => {
    res.json({ data: await auth.profile(res.locals.identity.sub) });
  });
  router.patch('/auth/me', live, async (req, res) => {
    await auth.setLanguage(res.locals.identity.sub, preferences.parse(req.body).language);
    res.sendStatus(204);
  });
  router.get(
    '/admin/access',
    authorize(auth, { role: 'administrator', live: true }),
    (_req, res) => {
      res.sendStatus(204);
    },
  );
  return router;
}
