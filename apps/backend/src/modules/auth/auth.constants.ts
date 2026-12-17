import { TimeConstants } from '../../common/constants/time.constants.ts';

export const AccountConstants = {
  ACTIVE_STATUS: 'active',
  PATIENT_ROLE: 'patient',
  ADMIN_ROLE: 'administrator',
} as const;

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
  VERIFICATION_TTL_HOURS: 24,
} as const;

export const SessionConstants = {
  STANDARD_TTL_MS: TimeConstants.DAY_MS,
  REMEMBER_ME_TTL_MS: 30 * TimeConstants.DAY_MS,
  MAX_DEVICE_LENGTH: 256,
  COOKIE_NAME: '__Host-dentcore',
  COOKIE_OPTIONS: { secure: true, httpOnly: true, sameSite: 'strict', path: '/' },
} as const;

export const AuthRateLimitConstants = {
  VERIFICATION_EMAILS: 10,
  VERIFY_EMAIL: 30,
  LOGIN: 20,
  REFRESH: 120,
} as const;
