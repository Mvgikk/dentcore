export const PasswordConstants = {
  HASH_VERSION: 'scrypt-v1',
  ENCODING: 'hex',
  SALT_BYTES: 16,
  KEY_BYTES: 64,
  SCRYPT_COST: 2 ** 17,
  SCRYPT_BLOCK_SIZE: 8,
  SCRYPT_PARALLELISM: 1,
  SCRYPT_MAX_MEMORY_BYTES: 160 * 1024 * 1024,
} as const;

export const TokenConstants = {
  ISSUER: 'dentcore',
  AUDIENCE: 'dentcore-api',
  SIGNING_ALGORITHM: 'HS256',
  SIGNING_KEY_BYTES: 32,
  ACCESS_TOKEN_TTL: '15m',
  OPAQUE_TOKEN_BYTES: 32,
  DIGEST_ALGORITHM: 'sha256',
} as const;
