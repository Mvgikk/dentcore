import { STATUS_CODES } from 'node:http';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, detail: string) {
    super(detail);
    this.status = status;
    this.code = code;
  }
}

function problem(error: unknown) {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) {
    return new ApiError(422, 'INVALID_INPUT', 'Check the submitted fields.');
  }
  if (error instanceof Error && 'type' in error) {
    if (error.type === 'entity.parse.failed') {
      return new ApiError(400, 'INVALID_JSON', 'Expected a valid JSON request body.');
    }
    if (error.type === 'entity.too.large') {
      return new ApiError(413, 'BODY_TOO_LARGE', 'Request body is too large.');
    }
  }
  console.error('Unexpected API failure:', error instanceof Error ? error.name : 'unknown');
  return new ApiError(500, 'INTERNAL_ERROR', 'The request could not be completed.');
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const { status, code, message } = problem(error);
  res
    .status(status)
    .type('application/problem+json')
    .json({
      type: `/problems/${code.toLowerCase().replaceAll('_', '-')}`,
      title: STATUS_CODES[status],
      status,
      detail: message,
      code,
    });
};
