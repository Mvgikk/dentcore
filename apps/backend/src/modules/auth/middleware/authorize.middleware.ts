import type { RequestHandler } from 'express';
import { ApiError } from '../../../common/errors/api.error.ts';
import type { AuthService } from '../auth.service.ts';
import { unauthorized, type Identity } from '../tokens.ts';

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
