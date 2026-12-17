import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { PasswordConstants } from '../auth.constants.ts';

const fallbackSalt = Buffer.alloc(PasswordConstants.SALT_BYTES).toString(
  PasswordConstants.ENCODING,
);

// scrypt uses ~128 MiB at these settings. Run it on the worker pool.
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    const options = {
      N: PasswordConstants.SCRYPT_COST,
      r: PasswordConstants.SCRYPT_BLOCK_SIZE,
      p: PasswordConstants.SCRYPT_PARALLELISM,
      maxmem: PasswordConstants.SCRYPT_MAX_MEMORY_BYTES,
    };
    scrypt(password, salt, PasswordConstants.KEY_BYTES, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

async function hash(password: string) {
  const salt = randomBytes(PasswordConstants.SALT_BYTES).toString(PasswordConstants.ENCODING);
  const key = await derive(password, salt);
  const encodedKey = key.toString(PasswordConstants.ENCODING);
  return `${PasswordConstants.HASH_VERSION}:${salt}:${encodedKey}`;
}

async function matches(password: string, stored?: string) {
  // Do the same expensive work for unknown addresses.
  const [version, salt, encodedKey] = stored?.split(':') ?? [];
  const candidate = await derive(password, salt ?? fallbackSalt);
  if (version !== PasswordConstants.HASH_VERSION || !encodedKey) return false;
  const expected = Buffer.from(encodedKey, PasswordConstants.ENCODING);
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}

const PasswordService = { hash, matches };

export default PasswordService;
