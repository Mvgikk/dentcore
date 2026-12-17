import {
  loginRequestSchema,
  registerRequestSchema,
  updateLanguageRequestSchema,
  verifyEmailRequestSchema,
  type AccessTokenResponseDto,
  type ApiResponse,
  type RegisterResponseDto,
  type UserProfileResponseDto,
} from '@dentcore/contracts';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors/unauthorized.error.ts';
import { SessionConstants } from './auth.constants.ts';
import type { AuthServiceInstance, SessionCredentials } from './services/auth.service.ts';

function refreshCookie(req: Request) {
  const cookies = parseCookie(req.headers.cookie ?? '');
  return cookies[SessionConstants.COOKIE_NAME];
}

function issue(res: Response<ApiResponse<AccessTokenResponseDto>>, session: SessionCredentials) {
  const options = { ...SessionConstants.COOKIE_OPTIONS, expires: session.expiresAt };
  res.cookie(SessionConstants.COOKIE_NAME, session.refreshToken, options);
  res.json({ data: { accessToken: session.accessToken } });
}

export function createAuthController(auth: AuthServiceInstance) {
  return {
    async register(req: Request, res: Response<ApiResponse<RegisterResponseDto>>) {
      const input = registerRequestSchema.parse(req.body);
      await auth.register(input);
      res.status(201).json({ data: { emailVerified: false } });
    },

    async verifyEmail(req: Request, res: Response) {
      const input = verifyEmailRequestSchema.parse(req.body);
      await auth.verifyEmail(input);
      res.sendStatus(204);
    },

    async resendVerification(_req: Request, res: Response) {
      await auth.resend(res.locals.identity.sub);
      res.sendStatus(204);
    },

    async login(req: Request, res: Response) {
      const input = loginRequestSchema.parse(req.body);
      const session = await auth.login(input, req.get('User-Agent') ?? '');
      issue(res, session);
    },

    async refresh(req: Request, res: Response) {
      const token = refreshCookie(req);
      if (!token) throw new UnauthorizedError();
      const session = await auth.refresh(token);
      issue(res, session);
    },

    async logout(req: Request, res: Response) {
      const token = refreshCookie(req);
      if (token) await auth.logout(token);
      res.clearCookie(SessionConstants.COOKIE_NAME, SessionConstants.COOKIE_OPTIONS);
      res.sendStatus(204);
    },

    async profile(_req: Request, res: Response<ApiResponse<UserProfileResponseDto>>) {
      const profile = await auth.profile(res.locals.identity.sub);
      res.json({ data: profile });
    },

    async setLanguage(req: Request, res: Response) {
      const input = updateLanguageRequestSchema.parse(req.body);
      await auth.setLanguage(res.locals.identity.sub, input);
      res.sendStatus(204);
    },

    adminAccess(_req: Request, res: Response) {
      res.sendStatus(204);
    },
  };
}
