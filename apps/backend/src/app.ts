import type { ApiResponse, HealthResponseDto } from '@dentcore/contracts';
import type { AuthModels } from '@dentcore/database';
import express from 'express';
import { HttpConstants } from './common/constants/http.constants.ts';
import { errorHandler } from './common/middleware/error-handler.middleware.ts';
import { notFound } from './common/middleware/not-found.middleware.ts';
import { authRouter } from './modules/auth/auth.routes.ts';
import { authorize } from './modules/auth/middleware/authorize.middleware.ts';
import AuthService from './modules/auth/services/auth.service.ts';
import type { SendVerification } from './modules/notifications/verification.ts';
import UsersService from './modules/users/services/users.service.ts';
import { usersRouter } from './modules/users/users.routes.ts';

interface AppOptions {
  models: AuthModels;
  key: Uint8Array;
  sendVerification: SendVerification;
  origin: string;
}

export function createApp(options?: AppOptions) {
  const app = express();
  app.disable('x-powered-by');

  app.get(`${HttpConstants.API_PREFIX}/health`, (_request, response) => {
    const body: ApiResponse<HealthResponseDto> = { data: { status: 'ok' } };
    response.json(body);
  });

  if (options) {
    const users = UsersService.create(options.models.User);
    const auth = AuthService.create({
      users,
      Session: options.models.Session,
      key: options.key,
      sendVerification: options.sendVerification,
    });
    const parseJson = express.json({ limit: HttpConstants.JSON_BODY_LIMIT });
    app.use(
      HttpConstants.API_PREFIX,
      parseJson,
      authRouter(auth, options.origin),
      usersRouter(users, {
        origin: options.origin,
        requireAccess: authorize(auth),
        requireLiveSession: authorize(auth, { live: true }),
      }),
    );
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
