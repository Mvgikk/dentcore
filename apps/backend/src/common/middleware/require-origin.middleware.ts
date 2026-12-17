import type { RequestHandler } from 'express';
import { ApiError } from '../errors/api.error.ts';

export function requireOrigin(origin: string): RequestHandler {
  return (req, _res, next) => {
    if (req.method !== 'GET' && req.get('Origin') !== origin) {
      throw new ApiError(403, 'INVALID_ORIGIN', 'Expected the DentCore frontend origin.');
    }
    next();
  };
}
