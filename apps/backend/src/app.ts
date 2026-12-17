import type { ApiResponse, HealthResponseDto } from '@dentcore/contracts';
import express from 'express';
import { ApiError, errorHandler } from './errors.ts';
import { authRouter } from './modules/auth/auth.routes.ts';
import type { AuthOptions } from './modules/auth/auth.service.ts';

export function createApp(auth?: AuthOptions) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/v1/health', (_request, response) => {
    const body: ApiResponse<HealthResponseDto> = { data: { status: 'ok' } };
    response.json(body);
  });

  if (auth) app.use('/api/v1', express.json({ limit: '16kb' }), authRouter(auth));

  app.use(() => {
    throw new ApiError(404, 'ROUTE_NOT_FOUND', 'No route matches this request.');
  });
  app.use(errorHandler);

  return app;
}
