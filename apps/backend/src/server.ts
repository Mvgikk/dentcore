import { randomBytes } from 'node:crypto';
import { databaseEnv, port } from '@dentcore/config';
import { connectDatabase, initAuthModels } from '@dentcore/database';
import { z } from 'zod';
import { createApp } from './app.ts';
import { HttpConstants } from './common/constants/http.constants.ts';
import { smtpConfigSchema } from './config/smtp.config.ts';
import { TokenConstants } from './modules/auth/auth.constants.ts';
import EmailService from './modules/notifications/services/email.service.ts';

const env = databaseEnv
  .extend({
    PORT: port.default(3000),
    FRONTEND_ORIGIN: z.url({ protocol: /^https?$/ }).default('http://localhost:5173'),
    JWT_SECRET: z.string().min(TokenConstants.SIGNING_KEY_BYTES).optional(),
  })
  .parse(process.env);
const smtpConfig = smtpConfigSchema.parse(process.env);
if (process.env.NODE_ENV === 'production' && !env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required in production.');
}
const origin = new URL(env.FRONTEND_ORIGIN).origin;
const signingKey = env.JWT_SECRET
  ? Buffer.from(env.JWT_SECRET)
  : randomBytes(TokenConstants.SIGNING_KEY_BYTES);
const database = await connectDatabase(env.MONGODB_URI);
const app = createApp({
  models: await initAuthModels(database),
  origin,
  key: signingKey,
  emailService: EmailService.create(smtpConfig),
});

const server = app.listen(env.PORT, (error) => {
  if (error) {
    console.error('Cannot start the DentCore API:', error.message);
    process.exitCode = 1;
    void database.destroy();
    return;
  }
  console.info(`DentCore API listening at http://localhost:${env.PORT}${HttpConstants.API_PREFIX}`);
});

function shutdown() {
  server.close(() => void database.destroy());
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
