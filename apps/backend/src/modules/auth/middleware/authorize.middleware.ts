import type { RequestHandler } from 'express';
import { ApiError } from '../../../common/errors/api.error.ts';
import { UnauthorizedError } from '../../../common/errors/unauthorized.error.ts';
import type { AuthServiceInstance } from '../services/auth.service.ts';
import type { Identity } from '../services/tokens.service.ts';

export function authorize(
  auth: AuthServiceInstance,
  permissions: { role?: Identity['role']; live?: boolean } = {},
): RequestHandler {
  return async (req, res, next) => {
    const bearer = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') ?? '');
    if (!bearer?.[1]) throw new UnauthorizedError();
    const identity = await auth.verifyAccess(bearer[1]);
    if (permissions.role && identity.role !== permissions.role) {
      throw new ApiError(403, 'FORBIDDEN', 'Insufficient permissions.');
    }
    if (permissions.live) await auth.requireLiveSession(identity);
    res.locals.identity = identity;
    next();
  };
}
