import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../errors/api.error.ts';

export function throttle(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Try again later.')),
  });
}
