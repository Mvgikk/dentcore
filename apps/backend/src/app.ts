import express from 'express';
import { ApiError, errorHandler } from './errors.ts';
import { authRouter } from './modules/auth/routes.ts';
import type { AuthOptions } from './modules/auth/service.ts';

export function createApp(auth?: AuthOptions) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/v1/health', (_request, response) => {
    response.json({ data: { status: 'ok' } });
  });

  if (auth) app.use('/api/v1', express.json({ limit: '16kb' }), authRouter(auth));

  app.use(() => {
    throw new ApiError(404, 'ROUTE_NOT_FOUND', 'No route matches this request.');
  });
  app.use(errorHandler);

  return app;
}
