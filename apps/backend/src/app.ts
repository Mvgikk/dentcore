import type { ApiResponse, HealthResponseDto } from '@dentcore/contracts';
import express from 'express';
import { errorHandler } from './common/middleware/error-handler.middleware.ts';
import { notFound } from './common/middleware/not-found.middleware.ts';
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

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
