import { createHash, randomBytes } from 'node:crypto';
import { userRoleSchema } from '@dentcore/contracts';
import { SignJWT, jwtVerify, errors } from 'jose';
import { z } from 'zod';
import { ApiError } from '../../common/errors/api.error.ts';

export function newToken() {
  return randomBytes(32).toString('base64url');
}

export function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

const objectId = z.string().regex(/^[0-9a-f]{24}$/);
const claims = z.object({
  sub: objectId,
  sid: objectId,
  role: userRoleSchema,
});
export type Identity = z.infer<typeof claims>;
const issuer = 'dentcore';
const audience = 'dentcore-api';

export function unauthorized() {
  return new ApiError(401, 'UNAUTHORIZED', 'A valid session is required.');
}

export function accessTokens(key: Uint8Array) {
  return {
    sign({ sub, sid, role }: Identity) {
      return new SignJWT({ sid, role })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(sub)
        .setIssuer(issuer)
        .setAudience(audience)
        .setIssuedAt()
        .setExpirationTime('15m')
        .sign(key);
    },
    async verify(token: string) {
      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: ['HS256'],
          issuer,
          audience,
          requiredClaims: ['exp', 'iat'],
          maxTokenAge: '15m',
        });
        const result = claims.safeParse(payload);
        if (!result.success) throw unauthorized();
        return result.data;
      } catch (error) {
        if (error instanceof errors.JOSEError) throw unauthorized();
        throw error;
      }
    },
  };
}
