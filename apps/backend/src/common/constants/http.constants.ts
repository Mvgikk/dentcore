import { TimeConstants } from './time.constants.ts';

export const HttpConstants = {
  API_PREFIX: '/api/v1',
  JSON_BODY_LIMIT: '16kb',
  RATE_LIMIT_WINDOW_MS: 15 * TimeConstants.MINUTE_MS,
} as const;
