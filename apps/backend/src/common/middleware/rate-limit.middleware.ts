import { rateLimit } from 'express-rate-limit';
import { HttpConstants } from '../constants/http.constants.ts';
import { ApiError } from '../errors/api.error.ts';

export function throttle(limit: number) {
  return rateLimit({
    windowMs: HttpConstants.RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Try again later.')),
  });
}
