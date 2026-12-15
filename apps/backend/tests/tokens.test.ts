import { randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';
import { expect, it, vi } from 'vitest';
import { accessTokens, type Identity } from '../src/modules/auth/tokens.ts';

const key = randomBytes(32);
const tokens = accessTokens(key);
const identity: Identity = {
  sub: randomBytes(12).toString('hex'),
  sid: randomBytes(12).toString('hex'),
  role: 'patient',
};

it('accepts a signed access token for exactly fifteen minutes', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const now = Date.now();
    const token = await tokens.sign(identity);
    vi.setSystemTime(now + 899_000);
    await expect(tokens.verify(token)).resolves.toEqual(identity);
    vi.setSystemTime(now + 900_000);
    await expect(tokens.verify(token)).rejects.toMatchObject({ status: 401 });
  } finally {
    vi.useRealTimers();
  }
});

it('rejects a different key, issuer or audience', async () => {
  const other = await accessTokens(randomBytes(32)).sign(identity);
  await expect(tokens.verify(other)).rejects.toMatchObject({ status: 401 });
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
    await expect(tokens.verify(token)).rejects.toMatchObject({ status: 401 });
  }
});
