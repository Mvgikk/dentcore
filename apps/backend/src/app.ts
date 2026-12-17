import type { ApiResponse, HealthResponseDto } from '@dentcore/contracts';
import express from 'express';
import { HttpConstants } from './common/constants/http.constants.ts';
import { errorHandler } from './common/middleware/error-handler.middleware.ts';
import { notFound } from './common/middleware/not-found.middleware.ts';
import { authRouter } from './modules/auth/auth.routes.ts';
import type { AuthOptions } from './modules/auth/services/auth.service.ts';

export function createApp(auth?: AuthOptions) {
  const app = express();
  app.disable('x-powered-by');

  app.get(`${HttpConstants.API_PREFIX}/health`, (_request, response) => {
    const body: ApiResponse<HealthResponseDto> = { data: { status: 'ok' } };
    response.json(body);
  });

  if (auth) {
    const parseJson = express.json({ limit: HttpConstants.JSON_BODY_LIMIT });
    app.use(HttpConstants.API_PREFIX, parseJson, authRouter(auth));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
