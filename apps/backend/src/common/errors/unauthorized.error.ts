import { ApiError } from './api.error.ts';

export class UnauthorizedError extends ApiError {
  constructor() {
    super(401, 'UNAUTHORIZED', 'A valid session is required.');
  }
}
