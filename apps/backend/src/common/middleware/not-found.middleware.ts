import type { RequestHandler } from 'express';
import { ApiError } from '../errors/api.error.ts';

export const notFound: RequestHandler = () => {
  throw new ApiError(404, 'ROUTE_NOT_FOUND', 'No route matches this request.');
};
