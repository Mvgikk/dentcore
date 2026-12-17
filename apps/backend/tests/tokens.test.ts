import { randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';
import { expect, it, vi } from 'vitest';
import { TimeConstants } from '../src/common/constants/time.constants.ts';
import TokenService, { type Identity } from '../src/modules/auth/services/tokens.service.ts';

const key = randomBytes(32);
const identity: Identity = {
  sub: randomBytes(12).toString('hex'),
  sid: randomBytes(12).toString('hex'),
  role: 'patient',
};

it('accepts a signed access token for exactly fifteen minutes', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const now = Date.now();
    const expiresAt = now + 15 * TimeConstants.MINUTE_MS;
    const token = await TokenService.signAccessToken(identity, key);
    vi.setSystemTime(expiresAt - TimeConstants.SECOND_MS);
    await expect(TokenService.verifyAccessToken(token, key)).resolves.toEqual(identity);
    vi.setSystemTime(expiresAt);
    await expect(TokenService.verifyAccessToken(token, key)).rejects.toMatchObject({ status: 401 });
  } finally {
    vi.useRealTimers();
  }
});

it('rejects a different key, issuer or audience', async () => {
  const other = await TokenService.signAccessToken(identity, randomBytes(32));
  await expect(TokenService.verifyAccessToken(other, key)).rejects.toMatchObject({ status: 401 });
  for (const claims of [{ iss: 'other' }, { aud: 'other' }]) {
    const token = await new SignJWT({
      ...identity,
      iss: 'dentcore',
      aud: 'dentcore-api',
      ...claims,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(key);
    await expect(TokenService.verifyAccessToken(token, key)).rejects.toMatchObject({ status: 401 });
  }
});
