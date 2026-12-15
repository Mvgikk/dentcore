import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// scrypt uses ~128 MiB at these settings. Run it on the worker pool.
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    const options = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
    scrypt(password, salt, 64, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt);
  return `scrypt-v1:${salt}:${key.toString('hex')}`;
}

export async function matchesPassword(password: string, stored?: string) {
  // Do the same expensive work for unknown addresses.
  const [version, salt, hex] = stored?.split(':') ?? [];
  const candidate = await derive(password, salt ?? '0'.repeat(32));
  if (version !== 'scrypt-v1' || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}
