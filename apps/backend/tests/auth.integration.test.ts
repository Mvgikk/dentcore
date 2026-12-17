import { randomBytes } from 'node:crypto';
import { connectDatabase, initAuthModels, type AuthModels } from '@dentcore/database';
import { MongoDBContainer, type StartedMongoDBContainer } from '@testcontainers/mongodb';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { TimeConstants } from '../src/common/constants/time.constants.ts';
import AuthService from '../src/modules/auth/services/auth.service.ts';
import TokenService from '../src/modules/auth/services/tokens.service.ts';
import { EmailDeliveryError } from '../src/modules/notifications/errors/email-delivery.error.ts';
import UsersService from '../src/modules/users/services/users.service.ts';

const origin = 'http://localhost:5173';
const key = randomBytes(32);
const messages = new Map<string, string[]>();
let container: StartedMongoDBContainer;
let db: Awaited<ReturnType<typeof connectDatabase>>;
let models: AuthModels;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  container = await new MongoDBContainer('mongo:8.0.40').start();
  db = await connectDatabase(
    `${container.getConnectionString()}/auth_test?replicaSet=rs0&directConnection=true`,
  );
  models = await initAuthModels(db);
}, 180_000);

beforeEach(() => {
  messages.clear();
  app = createApp({
    models,
    origin,
    key,
    emailService: {
      async send(message) {
        const link = message.text.trim().split('\n').at(-1)!;
        const token = new URL(link).hash.slice(1);
        const inbox = messages.get(message.to) ?? [];
        inbox.push(token);
        messages.set(message.to, inbox);
      },
    },
  });
});

afterAll(async () => {
  await db?.destroy();
  await container?.stop();
}, 30_000);

function patient(name: string) {
  return {
    firstName: 'Ada',
    lastName: 'Nowak',
    email: `${name}@example.test`,
    password: randomBytes(18).toString('hex'),
    language: 'pl' as const,
  };
}

function post(path: string) {
  return request(app).post(`/api/v1/auth/${path}`).set('Origin', origin);
}

async function login({ email, password }: ReturnType<typeof patient>, rememberMe = false) {
  const result = await post('login').send({ email, password, rememberMe }).expect(200);
  const cookie = result.get('Set-Cookie')![0]!;
  expect(cookie).toMatch(/; HttpOnly; Secure; SameSite=Strict/);
  expect(Object.keys(result.body.data)).toEqual(['accessToken']);
  return { cookie: cookie.split(';')[0]!, bearer: `Bearer ${result.body.data.accessToken}` };
}

it('rejects malformed, cross-origin and role-bearing submissions before registration', async () => {
  const input = patient('invalid');
  await post('register')
    .type('json')
    .send('{')
    .expect(400)
    .expect('Content-Type', /problem\+json/);
  const oversized = await post('register')
    .send({ firstName: 'a'.repeat(16 * 1024) })
    .expect(413)
    .expect('Content-Type', /problem\+json/);
  expect(oversized.body.code).toBe('BODY_TOO_LARGE');
  await post('register')
    .send({ ...input, role: 'administrator' })
    .expect(422);
  await post('register')
    .send({ ...input, password: 'short' })
    .expect(422);
  const missingOrigin = await request(app)
    .post('/api/v1/auth/refresh')
    .expect(403)
    .expect('Cache-Control', 'no-store')
    .expect('Content-Type', /problem\+json/);
  expect(missingOrigin.body.code).toBe('INVALID_ORIGIN');
  await post('login').set('Origin', 'https://other.example.test').send(input).expect(403);
  expect(await models.User.countDocuments({ email: input.email })).toBe(0);
});

it('allows unverified login and consumes exactly one verification, even concurrently', async () => {
  const input = patient('verification');
  const requestedAt = Date.now();
  const registration = await post('register')
    .send({
      firstName: ` ${input.firstName} `,
      lastName: input.lastName,
      email: ` ${input.email.toUpperCase()} `,
      password: input.password,
    })
    .expect(201);
  expect(registration.body).toEqual({ data: { emailVerified: false } });
  await post('register')
    .send({ ...input, email: input.email.toUpperCase() })
    .expect(409);
  const inbox = messages.get(input.email)!;
  expect(inbox.length).toBe(1);
  const token = inbox[0]!;
  const stored = await models.User.findOne({ email: input.email }).select(
    '+verificationHash +verificationExpiresAt +passwordHash',
  );
  const verificationExpiry = stored?.verificationExpiresAt?.getTime();
  expect(verificationExpiry).toBeGreaterThanOrEqual(requestedAt + TimeConstants.DAY_MS);
  expect(verificationExpiry).toBeLessThanOrEqual(Date.now() + TimeConstants.DAY_MS);
  expect(stored?.verificationHash).toBe(TokenService.digest(token));
  expect(stored?.passwordHash).not.toContain(input.password);
  const failedLogin = await post('login')
    .send({ email: input.email, password: 'incorrect' })
    .expect(401);
  expect(failedLogin.body.code).toBe('INVALID_CREDENTIALS');
  const { bearer } = await login(input);
  const profile = () =>
    request(app).get('/api/v1/users/me').set('Authorization', bearer).expect(200);
  expect((await profile()).body.data).toEqual({
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    emailVerified: false,
    language: 'pl',
    role: 'patient',
  });
  const results = await Promise.all([
    post('verify-email').send({ token }),
    post('verify-email').send({ token }),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([204, 422]);
  expect((await profile()).body.data.emailVerified).toBe(true);
  await post('resend-verification').set('Authorization', bearer).expect(204);
  expect(inbox.length).toBe(1);
});

it('keeps the account and invalidates replaced links even when delivery fails', async () => {
  let attempts = 0;
  const unavailable = createApp({
    models,
    origin,
    key,
    emailService: {
      async send() {
        attempts++;
        throw new EmailDeliveryError();
      },
    },
  });
  const input = patient('delivery-failure');
  const registration = await request(unavailable)
    .post('/api/v1/auth/register')
    .set('Origin', origin)
    .send(input)
    .expect(503)
    .expect('Content-Type', /problem\+json/);
  expect(registration.body.code).toBe('MAIL_UNAVAILABLE');
  expect(attempts).toBe(1);
  expect(messages.size).toBe(0);

  // Both app instances share the database and signing key, but not their listeners.
  const { bearer } = await login(input);
  const resend = (target: typeof app) =>
    request(target)
      .post('/api/v1/auth/resend-verification')
      .set('Origin', origin)
      .set('Authorization', bearer);
  await resend(app).expect(204);
  const inbox = messages.get(input.email)!;
  expect(inbox.length).toBe(1);
  const failedResend = await resend(unavailable).expect(503);
  expect(failedResend.body.code).toBe('MAIL_UNAVAILABLE');
  expect(attempts).toBe(2);
  expect(inbox.length).toBe(1);
  await post('verify-email').send({ token: inbox[0] }).expect(422);

  await resend(app).expect(204);
  expect(inbox.length).toBe(2);
  await post('verify-email').send({ token: inbox[1] }).expect(204);
});

it('protects profile routes and removes the former auth endpoints', async () => {
  await request(app).get('/api/v1/auth/me').expect(404);
  await request(app).patch('/api/v1/auth/me').set('Origin', origin).expect(404);
  await request(app).get('/api/v1/users/me').expect(401).expect('Cache-Control', 'no-store');
  await request(app).patch('/api/v1/users/me').set('Origin', origin).expect(401);
  const missingOrigin = await request(app)
    .patch('/api/v1/users/me')
    .expect(403)
    .expect('Cache-Control', 'no-store');
  expect(missingOrigin.body.code).toBe('INVALID_ORIGIN');
});

it('keeps credentials out of user lookups and restricts profile changes to active users', async () => {
  const users = UsersService.create(models.User);
  const input = patient('preferences');
  await post('register').send(input).expect(201);
  const { bearer } = await login(input);

  const user = await users.findByEmail(input.email);
  expect(user).toMatchObject({ email: input.email, language: 'pl' });
  const id = user!._id.toString();
  for (const account of [user, await users.findById(id)]) {
    expect(account).not.toHaveProperty('passwordHash');
    expect(account).not.toHaveProperty('verificationHash');
    expect(account).not.toHaveProperty('verificationExpiresAt');
  }

  const update = (language: string) =>
    request(app)
      .patch('/api/v1/users/me')
      .set('Origin', origin)
      .set('Authorization', bearer)
      .send({ language });
  const profile = () => request(app).get('/api/v1/users/me').set('Authorization', bearer);

  await update('invalid').expect(422);
  await update('en').expect(204);
  expect((await profile().expect(200)).body.data.language).toBe('en');

  await models.User.updateOne({ _id: id }, { status: 'inactive' });
  await profile().expect(401);
  await update('pl').expect(401);
  expect((await users.findById(id))?.language).toBe('en');
});

it('replaces expired links, and rejects inactive users on login and refresh', async () => {
  const input = patient('expired');
  await post('register').send(input).expect(201);
  const inbox = messages.get(input.email)!;
  const token = inbox[0];
  const { cookie, bearer } = await login(input);
  await models.User.updateOne({ email: input.email }, { verificationExpiresAt: new Date(0) });
  await post('verify-email').send({ token }).expect(422);
  await post('resend-verification').set('Authorization', bearer).expect(204);
  expect(inbox.length).toBe(2);
  expect(inbox[1] !== token).toBe(true);
  await post('verify-email').send({ token: inbox[1] }).expect(204);
  await models.User.updateOne({ email: input.email }, { status: 'inactive' });
  await post('refresh').set('Cookie', cookie).expect(401);
  await post('login').send({ email: input.email, password: input.password }).expect(401);
});

it('rotates once, preserves expiry, and immediately blocks refresh and sensitive writes after logout', async () => {
  const input = patient('rotate');
  await post('register').send(input).expect(201);
  const { cookie, bearer } = await login(input, true);
  const original = await models.Session.findOne({
    refreshHash: TokenService.digest(cookie.split('=')[1]!),
  }).orFail();
  expect(original.expiresAt.getTime() - original.createdAt.getTime()).toBe(
    30 * TimeConstants.DAY_MS,
  );
  await post('logout')
    .set('Cookie', cookie)
    .set('Origin', 'https://other.example.test')
    .expect(403);
  const refresh = () => post('refresh').set('Cookie', cookie);
  const results = await Promise.all([refresh(), refresh()]);
  expect(results.map((result) => result.status).sort()).toEqual([200, 401]);
  const winner = results.find((result) => result.status === 200)!;
  expect(winner.body).toEqual({ data: { accessToken: expect.any(String) } });
  const rotated = winner.get('Set-Cookie')![0]!.split(';')[0]!;
  expect(rotated).not.toBe(cookie);
  await refresh().expect(401);
  expect((await models.Session.findById(original._id).orFail()).expiresAt).toEqual(
    original.expiresAt,
  );
  await post('logout').set('Cookie', rotated).expect(204);
  await post('refresh').set('Cookie', rotated).expect(401);
  await request(app)
    .patch('/api/v1/users/me')
    .set('Origin', origin)
    .set('Authorization', bearer)
    .send({ language: 'en' })
    .expect(401);
  // Ordinary reads remain stateless until this access token expires.
  await request(app).get('/api/v1/users/me').set('Authorization', bearer).expect(200);
});

it('gates administrator access by role and live session and never promotes existing patients', async () => {
  const users = UsersService.create(models.User);
  const access = (token: string) =>
    request(app).get('/api/v1/admin/access').set('Authorization', token);
  const input = patient('ordinary');
  await post('register').send(input).expect(201);
  await expect(AuthService.initializeAdmin(users, input)).rejects.toMatchObject({
    code: 'EMAIL_IN_USE',
  });
  const invalidToken = await access('Bearer invalid').expect(401);
  expect(invalidToken.body.code).toBe('UNAUTHORIZED');
  await access((await login(input)).bearer).expect(403);
  const admin = patient('administrator');
  await AuthService.initializeAdmin(users, admin);
  const { bearer, cookie } = await login(admin);
  await access(bearer).expect(204);
  const session = await models.Session.findOne({
    refreshHash: TokenService.digest(cookie.split('=')[1]!),
  }).orFail();
  expect(session.expiresAt.getTime() - session.createdAt.getTime()).toBe(TimeConstants.DAY_MS);
  await models.Session.updateOne({ _id: session._id }, { expiresAt: new Date(0) });
  await access(bearer).expect(401);
  await post('refresh').set('Cookie', cookie).expect(401);
});
