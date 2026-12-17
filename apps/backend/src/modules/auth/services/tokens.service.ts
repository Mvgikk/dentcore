import { createHash, randomBytes } from 'node:crypto';
import { userRoleSchema } from '@dentcore/contracts';
import { SignJWT, jwtVerify, errors } from 'jose';
import { z } from 'zod';
import { UnauthorizedError } from '../../../common/errors/unauthorized.error.ts';
import { TokenConstants } from '../auth.constants.ts';

function generateOpaqueToken() {
  return randomBytes(TokenConstants.OPAQUE_TOKEN_BYTES).toString('base64url');
}

function digest(token: string) {
  return createHash(TokenConstants.DIGEST_ALGORITHM).update(token).digest('hex');
}

const objectId = z.string().regex(/^[0-9a-f]{24}$/);
const claims = z.object({
  sub: objectId,
  sid: objectId,
  role: userRoleSchema,
});
type Identity = z.infer<typeof claims>;

function signAccessToken(identity: Identity, key: Uint8Array) {
  return new SignJWT({ sid: identity.sid, role: identity.role })
    .setProtectedHeader({ alg: TokenConstants.SIGNING_ALGORITHM, typ: 'JWT' })
    .setSubject(identity.sub)
    .setIssuer(TokenConstants.ISSUER)
    .setAudience(TokenConstants.AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(TokenConstants.ACCESS_TOKEN_TTL)
    .sign(key);
}

async function verifyAccessToken(token: string, key: Uint8Array): Promise<Identity> {
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: [TokenConstants.SIGNING_ALGORITHM],
      issuer: TokenConstants.ISSUER,
      audience: TokenConstants.AUDIENCE,
      requiredClaims: ['exp', 'iat'],
      maxTokenAge: TokenConstants.ACCESS_TOKEN_TTL,
    });
    const result = claims.safeParse(payload);
    if (!result.success) throw new UnauthorizedError();
    return result.data;
  } catch (error) {
    if (error instanceof errors.JOSEError) throw new UnauthorizedError();
    throw error;
  }
}

const TokenService = { generateOpaqueToken, digest, signAccessToken, verifyAccessToken };

export type { Identity };
export default TokenService;
