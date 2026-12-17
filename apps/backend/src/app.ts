import type { ApiResponse, HealthResponseDto } from '@dentcore/contracts';
import type { AppModels } from '@dentcore/database';
import express from 'express';
import { HttpConstants } from './common/constants/http.constants.ts';
import AsyncEventBus from './common/events/async-event-bus.ts';
import { errorHandler } from './common/middleware/error-handler.middleware.ts';
import { notFound } from './common/middleware/not-found.middleware.ts';
import type { ApplicationEvents } from './events/application.events.ts';
import { authRouter } from './modules/auth/auth.routes.ts';
import { authorize } from './modules/auth/middleware/authorize.middleware.ts';
import AuthService from './modules/auth/services/auth.service.ts';
import { catalogueRouter } from './modules/catalogue/catalogue.routes.ts';
import CatalogueService from './modules/catalogue/services/catalogue.service.ts';
import { createEmailVerificationRequestedListener } from './modules/notifications/listeners/email-verification-requested.listener.ts';
import type { EmailServiceInstance } from './modules/notifications/services/email.service.ts';
import UsersService from './modules/users/services/users.service.ts';
import { usersRouter } from './modules/users/users.routes.ts';

interface AppOptions {
  models: AppModels;
  key: Uint8Array;
  emailService: EmailServiceInstance;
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
    const events = AsyncEventBus.create<ApplicationEvents>({
      EmailVerificationRequested: createEmailVerificationRequestedListener({
        emailService: options.emailService,
        origin: options.origin,
      }),
    });
    const users = UsersService.create(options.models.User);
    const catalogue = CatalogueService.create(options.models);
    const auth = AuthService.create({
      users,
      Session: options.models.Session,
      key: options.key,
      events,
    });
    const parseJson = express.json({ limit: HttpConstants.JSON_BODY_LIMIT });
    app.use(
      HttpConstants.API_PREFIX,
      parseJson,
      catalogueRouter(catalogue),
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
