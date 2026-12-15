# 003 · Authentication and roles

[Review order](README.md) · [Previous: infrastructure](002-local-infrastructure.md) · **Task 1.3** · `feature/authentication` working tree based on `a5505c7`

At review time, **22 files were new and 20 were modified**, all unstaged.
`git diff a5505c7 -- <path>` shows a modified file. Open the links for the
new files: they do not occur in the infrastructure commit.

Start with one distinction from [ADR 002](../decisions/002-authentication-and-session-management.md):
**a user is an account; a session represents one login**. Verification changes
the account. Logout revokes one session. A signed access token connects the two.

## 1. Read the contract before the implementation

| File | Change | What it contributes |
| --- | --- | --- |
| [`docs/api.md`](../api.md) | Modified | The authentication table defines inputs, success responses, error codes, origin checks and which endpoints require a live session. Compare `GET /auth/me` with `PATCH /auth/me`. |
| [`docs/database-design.md`](../database-design.md) | Modified | Explains why verification data belongs to a user while the rotating credential belongs to a session. A conditional update can consume either token in a single document write. |
| [`.env.example`](../../.env.example) | Modified | Adds `FRONTEND_ORIGIN` for browser origin checks and verification links. Documents the optional local signing key without storing a secret. |
| [`apps/backend/package.json`](../../apps/backend/package.json) | Modified | Adds `jose` for JWTs, `cookie` for parsing, `express-rate-limit` for throttling and Nodemailer for SMTP. Adds `admin:init` and test dependencies for operating against real MongoDB. |
| [`apps/frontend/package.json`](../../apps/frontend/package.json) | Modified | Adds routing, Axios, TanStack Query, React Hook Form with Zod, i18next, icons and Inter. The Playwright script loads the root environment before browser tests. |
| [`pnpm-lock.yaml`](../../pnpm-lock.yaml) | Modified | Pins the versions behind these API and UI choices. Compare the backend and frontend `importers` to see which process needs each dependency. |

## 2. Establish persistence and credential rules

| File | Change | What it contributes |
| --- | --- | --- |
| [`packages/database/src/auth.ts`](../../packages/database/src/auth.ts) | Created | Defines Mongoose `User` and `Session` schemas. `initAuthModels(connection)` binds them to the caller's connection and awaits index creation before traffic arrives. `UserProfile` limits the fields intended for display. |
| [`packages/database/src/index.ts`](../../packages/database/src/index.ts) | Modified | Re-exports `initAuthModels`, `AuthModels` and `UserProfile` beside `connectDatabase()`. The API can use the package's public interface with either a development or test connection. |
| [`apps/backend/src/errors.ts`](../../apps/backend/src/errors.ts) | Created | `ApiError` carries an HTTP status and stable code. `problem()` maps validation and body-parser failures; `errorHandler` emits Problem Details instead of leaking raw exceptions. |
| [`apps/backend/src/modules/auth/schemas.ts`](../../apps/backend/src/modules/auth/schemas.ts) | Created | Zod validates request bodies and infers the service input types. Strict registration rejects an injected `role`, normalizes email, defaults language to `pl` and leaves passwords untrimmed. |
| [`apps/backend/src/modules/auth/passwords.ts`](../../apps/backend/src/modules/auth/passwords.ts) | Created | `hashPassword()` uses a fresh salt and asynchronous Node `scrypt`. `matchesPassword()` performs a derivation even for unknown addresses and compares equal-length keys with `timingSafeEqual`. |
| [`apps/backend/src/modules/auth/tokens.ts`](../../apps/backend/src/modules/auth/tokens.ts) | Created | `newToken()` generates 32 random bytes; `digest()` hashes opaque tokens. `accessTokens(key)` issues and verifies 15-minute HS256 JWTs, including issuer, audience, user ID (`sub`), session ID (`sid`) and role. |

### Three credentials, three jobs

| Credential | Where it goes | Why it works this way |
| --- | --- | --- |
| Password | The server stores a version, salt and scrypt result. | User-chosen passwords need an intentionally expensive derivation. Login explicitly selects the normally hidden `passwordHash`. |
| Verification or refresh token | The raw random value goes into an email link or an HttpOnly cookie. MongoDB stores its SHA-256 digest. | The API can find the matching document by digest and invalidate the credential by removing or replacing that digest. |
| Access JWT | The login or refresh response supplies `data.accessToken`. The browser retains it in memory. | Ordinary requests verify a signature without loading a session. Sensitive actions also check the session in MongoDB. |

In `auth.ts`, look for the sparse unique verification index: verified users
can all omit this field. The `expiresAt` TTL index removes expired sessions
eventually. The service must still reject an expired session immediately.

## 3. Assemble the backend from use cases to HTTP

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/backend/src/modules/notifications/verification.ts`](../../apps/backend/src/modules/notifications/verification.ts) | Created | `verificationMailer(origin, port)` returns a `SendVerification` function. It delivers Polish or English text via SMTP and puts the token after `#`, outside the initial HTTP request URL. |
| [`apps/backend/src/modules/auth/service.ts`](../../apps/backend/src/modules/auth/service.ts) | Created | `createAuthService()` accepts models, a key and the mail function. Its methods coordinate hashing, account checks, session writes and delivery without receiving Express requests. `initializeAdmin()` shares account creation with a different, fixed role. |
| [`apps/backend/src/modules/auth/routes.ts`](../../apps/backend/src/modules/auth/routes.ts) | Created | `authRouter()` contains the thin controller callbacks. It checks the origin, applies rate limits, parses inputs and calls the service. `authorize()` enforces bearer, role and optional live-session checks. `issue()` separates the cookie from the JSON response. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Modified | `createApp(auth?)` mounts a 16 KB JSON parser and the router under `/api/v1` when dependencies are supplied. Unknown routes now throw `ApiError`; `errorHandler` runs last. Health tests can still call `createApp()` alone. |
| [`apps/backend/src/server.ts`](../../apps/backend/src/server.ts) | Modified | The startup code validates API settings, connects, initializes models and passes the signing key, origin and mailer into `createApp`. A missing local key generates a fresh one; production requires `JWT_SECRET`. |
| [`apps/backend/scripts/init-admin.ts`](../../apps/backend/scripts/init-admin.ts) | Created | Reads `ADMIN_*` values, reuses `registration.safeParse()` and calls `initializeAdmin()` with real models. Closes the connection in `finally`. It creates a verified administrator and rejects an existing email instead of promoting a patient. |

**Why inject the mailer?** The service calls the same `sendVerification`
function in every environment. The API integration test supplies a function
that records tokens in a map. The browser test starts `server.ts`, so the
same service sends a real message to Mailpit.

## 4. Set up browser state before reading the screens

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/frontend/src/locales/pl.ts`](../../apps/frontend/src/locales/pl.ts) | Created | Defines the default interface, field feedback and translations for stable API error codes. Components request keys rather than displaying server error text. |
| [`apps/frontend/src/locales/en.ts`](../../apps/frontend/src/locales/en.ts) | Created | Provides the English equivalents. `typeof pl` makes missing translation keys a TypeScript error. |
| [`apps/frontend/src/lib/i18n.ts`](../../apps/frontend/src/lib/i18n.ts) | Created | Connects both dictionaries to React through `initReactI18next`. Reads the guest language from `localStorage` and falls back to Polish. |
| [`apps/frontend/src/lib/api.ts`](../../apps/frontend/src/lib/api.ts) | Created | Exports the shared query client, `publicApi` and authenticated `api`. The latter attaches the in-memory bearer token. `refresh()`, `switchAccount()` and the interceptors coordinate rotation, one retry and account changes. |
| [`apps/frontend/src/features/auth/profile.ts`](../../apps/frontend/src/features/auth/profile.ts) | Created | `useProfile()` queries `/auth/me` under `profileKey`. It turns `UNAUTHORIZED` into a guest (`null`), preserves other failures for the UI and refreshes signed-in profiles on window focus. |
| [`apps/frontend/src/main.tsx`](../../apps/frontend/src/main.tsx) | Modified | Loads Inter and translations. `QueryClientProvider` and `BrowserRouter` put the shared cache and URL navigation above `App`, so every screen uses the same instances. |

In `lib/api.ts`, distinguish `undefined` (the tab has not yet tried to
restore the session) from `null` (signed out). `pendingRefresh` shares one
promise among concurrent requests in the tab. `withCookieLock()` uses Web
Locks when available to serialize cookie changes across tabs. `BroadcastChannel`
announces login or logout, without broadcasting the access token.

## 5. Follow the visible interaction

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/frontend/src/features/auth/Account.tsx`](../../apps/frontend/src/features/auth/Account.tsx) | Created | `Problem` maps errors to translated feedback. `VerifyEmail` reads the URL fragment and waits for confirmation. `Account` displays profile state, requests a replacement link, checks administrator access and handles logout. |
| [`apps/frontend/src/features/auth/Forms.tsx`](../../apps/frontend/src/features/auth/Forms.tsx) | Created | `Field` associates labels, hints and password visibility controls. `RegisterForm` and `LoginForm` use React Hook Form with `zodResolver`, submit through the clients above and surface failures through `Problem`. |
| [`apps/frontend/src/assets/clinic.svg`](../../apps/frontend/src/assets/clinic.svg) | Created | Supplies the local dental-clinic illustration. It is decorative, so the surrounding UI remains understandable without it. |
| [`apps/frontend/src/App.module.scss`](../../apps/frontend/src/App.module.scss) | Modified | Extends the initial palette into surface, action, focus and error styles. The desktop illustration and form sit side by side; narrow screens prioritize the form. |
| [`apps/frontend/src/App.tsx`](../../apps/frontend/src/App.tsx) | Modified | Composes the above pieces. `/` selects login or account from `useProfile()`, `/register` loads the registration form and `/verify-email` shows verification. Language changes update guest storage or call `PATCH /auth/me` and invalidate the profile. |

## 6. Read the evidence from the smallest test to the full browser

| File | Change | What it verifies or enables |
| --- | --- | --- |
| [`apps/backend/tests/tokens.test.ts`](../../apps/backend/tests/tokens.test.ts) | Created | Two Vitest tests use a controlled clock to accept a JWT at 899 seconds and reject it at 900, then reject a different key, issuer or audience. |
| [`apps/backend/tests/auth.integration.test.ts`](../../apps/backend/tests/auth.integration.test.ts) | Created | Five Supertest cases exercise real indexes and updates in disposable MongoDB. They cover invalid input and origins, duplicate email, unverified login, single-use verification, link replacement, inactive users, competing refreshes, logout, expiry and role checks. |
| [`apps/backend/tests/browser-server.ts`](../../apps/backend/tests/browser-server.ts) | Created | Starts a separate `MongoDBContainer`, overrides `MONGODB_URI`, then dynamically imports `server.ts`. The order matters: the real server reads its environment when the module loads. |
| [`apps/frontend/vite.config.ts`](../../apps/frontend/vite.config.ts) | Modified | Requires a predictable dev port and reads `API_PROXY_PORT` for `/api`. This lets the browser test target its own API while normal development defaults to port 3000. |
| [`apps/frontend/playwright.config.ts`](../../apps/frontend/playwright.config.ts) | Created | Playwright launches the test API on 3001 and Vite preview on 5174. It sets the matching frontend origin and proxy port, then waits for both servers. Preview serves the latest frontend build. |
| [`apps/frontend/e2e/auth.spec.ts`](../../apps/frontend/e2e/auth.spec.ts) | Created | One browser test starts in Polish, registers in English, retrieves a unique recipient's link via Mailpit's API, confirms it in the UI, signs in, saves Polish, reloads and verifies that logout survives another reload. |
| [`apps/frontend/tsconfig.json`](../../apps/frontend/tsconfig.json) | Modified | Includes the Playwright configuration and `e2e` sources in strict type checks alongside the frontend. |

## 7. Make the flow repeatable

| File | Change | What it contributes |
| --- | --- | --- |
| [`package.json`](../../package.json) | Modified | Exposes `admin:init` and `test:browser` at the root. Excludes browser specs from fast Vitest discovery so each runner owns its own tests. |
| [`.gitignore`](../../.gitignore) | Modified | Excludes Playwright's `test-results/` and `playwright-report/` output while keeping test sources in the review. |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | Modified | Installs Chromium and its system dependencies, then runs the browser suite after the build and infrastructure check, while Mailpit is available. |
| [`README.md`](../../README.md) | Modified | Documents the manual patient workflow, local signing-key behavior, administrator provisioning and browser-test prerequisites. |
| [`docs/development.md`](../development.md) | Modified | Explains which services the browser suite owns and why it shares Mailpit but never uses the development patient database. |
| [`docs/progress.md`](../progress.md) | Modified | Records the 1.3 acceptance checks and points to the bilingual catalogue in 1.4. |

## Execution flow A: register and verify a patient

1. **Browser input.** `RegisterForm` in `Forms.tsx` runs `handleSubmit` with the Zod resolver. `publicApi.post('/auth/register', ...)` includes the selected language. The Axios base URL and Vite proxy produce `POST /api/v1/auth/register`.
2. **HTTP boundary.** `createApp()` in `app.ts` parses JSON. `authRouter()` in `routes.ts` sets `Cache-Control: no-store`, checks `Origin`, applies `mailLimit`, then runs `registration.parse(req.body)`. The browser's validation is a convenience; the server decides what is valid.
3. **Account write.** `register()` in `service.ts` calls `newToken()` and `createUser()` with the fixed role `patient`. `hashPassword()` derives the password hash. `verificationFields()` supplies a token digest and 24-hour expiry. `User.create()` writes the document; a duplicate email becomes `409 EMAIL_IN_USE`.
4. **Delivery and rendering.** `deliver()` calls the injected `verificationMailer()` sender. On success the controller returns `201` with `data.emailVerified: false`. `RegisterForm` sets `recipient` and renders the inbox instructions. If SMTP fails after the write, the account exists; `503 MAIL_UNAVAILABLE` directs the patient to sign in and request another link.
5. **Explicit confirmation.** The link opens `/verify-email#<token>`. `VerifyEmail` reads `useLocation().hash`. Only the button sends `POST /api/v1/auth/verify-email`, so fetching the page alone does not consume the link.
6. **Single-use update.** `verifyEmail()` matches the digest, unexpired deadline, active status and unverified flag in one `User.updateOne()`. It sets `emailVerified` and removes both verification fields. The first matching request returns `204`; reuse returns `422 INVALID_LINK`. The component refreshes a signed-in profile and replaces the URL to remove the token.

## Execution flow B: sign in, reload and sign out

1. `LoginForm` calls `login()` in `lib/api.ts`. The `/auth/login` controller validates credentials and passes them plus the user agent to `service.login()`. That method selects `passwordHash`, calls `matchesPassword()` and checks account status. Unverified patients may sign in.
2. `Session.create()` records the user, device, refresh digest and fixed expiry: 24 hours or 30 days with **Remember me**. `tokens.sign()` includes the user ID, session ID and role. `issue()` returns the access JWT as JSON and sets the opaque refresh value in the `Secure`, `HttpOnly`, `SameSite=Strict` `__Host-dentcore` cookie.
3. `switchAccount()` stores the JWT in memory and resets the profile query. `useProfile()` requests `GET /auth/me`; `authorize()` verifies the JWT and writes the identity to `res.locals`. `profile()` selects the public fields. `App` now renders `Account`.
4. On reload, the access token is gone. The request interceptor calls `refresh()` before fetching the profile. The browser supplies the cookie. `service.refresh()` uses `Session.findOneAndUpdate()` to match the old digest, no revocation and a future expiry, replacing the digest in that same write. Only one competing request can match. `activeUser()` then loads the current role for a new JWT.
5. For an eligible `401`, the response interceptor can refresh and replay **once** through `publicApi`, which has no retry interceptor. `sessionVersion` prevents replay across an account change. A rejected refresh clears the local session.
6. `Account` calls `logout()`. The API revokes the matching session and clears the cookie. `switchAccount(null)` clears the local profile and the tab broadcasts logout. A later refresh fails even if the old cookie is supplied manually.

## Execution flow C: where access is enforced

Follow `GET /api/v1/admin/access` in `routes.ts`. `Account` asks for this
check only for an administrator, but a direct request still goes through
`authorize(auth, { role: 'administrator', live: true })`:

| Request | Decision | Response |
| --- | --- | --- |
| Missing or invalid JWT | `authorize()` or `tokens.verify()` rejects the identity. | `401` |
| Valid patient JWT | The signed role fails the administrator check. | `403 FORBIDDEN` |
| Administrator JWT with a revoked or expired session | `requireLiveSession()` cannot match the user, session and validity conditions. | `401` |
| Administrator JWT with a matching live session | Middleware calls `next()` and the controller grants panel access. | `204` |

Compare this with `GET /auth/me`: it reads the active user but skips the
session lookup. A previously issued JWT can still authorize that ordinary
read until it expires. The logout integration case deliberately checks both
the permitted read and the immediately rejected `PATCH /auth/me`.

## Verification recorded for 1.3

| Command | Local result |
| --- | --- |
| `pnpm install --frozen-lockfile` | All seven workspace projects resolved with the lockfile up to date. |
| `pnpm run check` | Formatting, linting, strict type checks and builds passed; 4 fast tests passed (2 health/error tests and 2 JWT tests). |
| `pnpm run test:integration` | 6 tests passed in 2 files: the rollback test from 1.2 and 5 authentication tests. Competing refreshes produced one `200` and one `401`; competing confirmations produced one `204` and one `422`. |
| `node --conditions=development scripts/init-admin.ts` from `apps/backend` | With temporary administrator settings and a disposable database, printed `Administrator created.` The integration suite separately checked that an existing patient cannot be promoted. |
| `PLAYWRIGHT_CHANNEL=chrome pnpm run test:browser` (Bash) | 1/1 passed in installed Chrome using the isolated API, built frontend and Mailpit. The final configuration uses Vite preview so it can coexist with a running development server. |

For a fresh run, follow [the setup and verification commands](../../README.md#verify-changes).
`pnpm run check` builds the frontend; integration and browser suites are
separate commands. The browser test covers the patient journey. The direct
administrator permission checks are in the API integration suite.

[Return to the review order](README.md)
