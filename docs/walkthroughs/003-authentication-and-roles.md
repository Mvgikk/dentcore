# 003 · Authentication and roles

[Review order](README.md) · [Previous: infrastructure](002-local-infrastructure.md) · **Task 1.3** · `a5505c7` → `c1fdadf` and DTO follow-up

The original implementation created 22 files and modified 20, excluding
the walkthroughs. Use `git show c1fdadf:<path>` for that version. Start with
the shared contracts below when reviewing the current code. The original
change labels in sections 1–7 refer to the first implementation.

Start with one distinction from [ADR 002](../decisions/002-authentication-and-session-management.md):
**a user is an account; a session represents one login**. Verification changes
the account. Logout revokes one session. A signed access token connects the two.

## Shared DTO follow-up

A DTO describes data sent across the API boundary. Before this refactor, the
backend derived the profile type from Mongoose and React declared another
copy. Both now depend on the same small package:

```text
React forms and Axios  →  @dentcore/contracts  ←  Auth controller and service
                                                        ↓
                                                @dentcore/database
```

### A. Establish the shared package

| File | Change | Review focus |
| --- | --- | --- |
| [`packages/contracts/package.json`](../../packages/contracts/package.json) | Created | Exports TypeScript source for development, browsers and type checks, and compiled JavaScript for Node. Zod is the only runtime dependency. |
| [`packages/contracts/tsconfig.json`](../../packages/contracts/tsconfig.json) | Created | Extends the strict baseline without Node or DOM globals. The same DTOs must work on both sides. |
| [`packages/contracts/src/common/dto/api-response.dto.ts`](../../packages/contracts/src/common/dto/api-response.dto.ts) | Created | Wraps successful JSON payloads in `ApiResponse<T>`. |
| [`packages/contracts/src/common/dto/problem-details.dto.ts`](../../packages/contracts/src/common/dto/problem-details.dto.ts) | Created | Describes the error fields read by API clients. |
| [`packages/contracts/src/health/dto/health-response.dto.ts`](../../packages/contracts/src/health/dto/health-response.dto.ts) | Created | Defines the health endpoint's `status: 'ok'` payload. |
| [`packages/contracts/src/auth/auth.schemas.ts`](../../packages/contracts/src/auth/auth.schemas.ts) | Created | Shares email normalization, supported languages and roles across the auth contracts. |
| [`packages/contracts/src/auth/dto/register-request.dto.ts`](../../packages/contracts/src/auth/dto/register-request.dto.ts) | Created | Keeps registration validation and its inferred DTO together. Language defaults to Polish. |
| [`packages/contracts/src/auth/dto/register-response.dto.ts`](../../packages/contracts/src/auth/dto/register-response.dto.ts) | Created | Describes the initial unverified state of a new patient. |
| [`packages/contracts/src/auth/dto/verify-email-request.dto.ts`](../../packages/contracts/src/auth/dto/verify-email-request.dto.ts) | Created | Validates the verification token in the browser and the API. |
| [`packages/contracts/src/auth/dto/login-request.dto.ts`](../../packages/contracts/src/auth/dto/login-request.dto.ts) | Created | Reuses the email schema and defaults `rememberMe` to `false`. |
| [`packages/contracts/src/auth/dto/access-token-response.dto.ts`](../../packages/contracts/src/auth/dto/access-token-response.dto.ts) | Created | Defines the single public field returned by both login and refresh. |
| [`packages/contracts/src/auth/dto/user-profile-response.dto.ts`](../../packages/contracts/src/auth/dto/user-profile-response.dto.ts) | Created | Lists the six public fields read by the profile screen. |
| [`packages/contracts/src/auth/dto/update-language-request.dto.ts`](../../packages/contracts/src/auth/dto/update-language-request.dto.ts) | Created | Limits profile updates to a supported language. |
| [`packages/contracts/src/index.ts`](../../packages/contracts/src/index.ts) | Created | Re-exports the contracts so both apps import from `@dentcore/contracts` regardless of file layout. |
| [`apps/backend/package.json`](../../apps/backend/package.json) | Modified | Links the API to the new workspace so Node and TypeScript resolve the same named imports. |
| [`apps/frontend/package.json`](../../apps/frontend/package.json) | Modified | Links React to the same package without importing backend source. |
| [`pnpm-lock.yaml`](../../pnpm-lock.yaml) | Modified | Records the new workspace, its Zod dependency and both application links. |
| [`apps/frontend/tsconfig.json`](../../apps/frontend/tsconfig.json) | Modified | Allows the explicit `.ts` import in the contracts entry point. Vite still emits the browser bundle. |

### B. Separate persistence, service results and HTTP responses

| File | Change | Review focus |
| --- | --- | --- |
| `apps/backend/src/modules/auth/schemas.ts` | Deleted | Its rules moved to the shared auth contract. Compare with `git show c1fdadf:apps/backend/src/modules/auth/schemas.ts`. |
| [`packages/database/src/auth.ts`](../../packages/database/src/auth.ts) | Modified | Removes the model-derived `UserProfile` type. Storage fields and indexes remain the database package's responsibility. |
| [`packages/database/src/index.ts`](../../packages/database/src/index.ts) | Modified | Stops exporting the obsolete profile type. |
| [`apps/backend/src/modules/auth/services/tokens.service.ts`](../../apps/backend/src/modules/auth/services/tokens.service.ts) | Modified, later renamed | Reuses `userRoleSchema` while keeping JWT claims and signing logic private. |
| `apps/backend/src/modules/notifications/verification.ts` | Modified, later deleted | Separated the recipient from the database profile. The [verification event](#email-notifications-follow-up) now carries the email and language. |
| [`apps/backend/src/modules/auth/services/auth.service.ts`](../../apps/backend/src/modules/auth/services/auth.service.ts) | Renamed from `apps/backend/src/modules/auth/service.ts`, modified | Consumes parsed DTOs. Login and refresh return internal `SessionCredentials`. Account persistence and profile mapping now live in the [users module](#users-module-follow-up). |
| [`apps/backend/src/modules/auth/auth.controller.ts`](../../apps/backend/src/modules/auth/auth.controller.ts) | Created | `createAuthController(auth)` receives the service and returns named handlers. They parse JSON with the shared schemas and send responses. `issue()` separates the refresh cookie from the public token response. |
| [`apps/backend/src/modules/auth/auth.routes.ts`](../../apps/backend/src/modules/auth/auth.routes.ts) | Renamed from `apps/backend/src/modules/auth/routes.ts`, modified | `authRouter()` wires the service into middleware and the controller. Each route lists the checks that run before its handler. |
| [`apps/backend/scripts/init-admin.ts`](../../apps/backend/scripts/init-admin.ts) | Modified | Reuses the shared registration schema for account details. The script still controls role assignment. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Modified | Mounts the renamed router and types the health response with the same success envelope as auth. |
| `apps/backend/src/errors.ts` | Modified, later split | The [global error handler](../../apps/backend/src/common/middleware/error-handler.middleware.ts) maps each error to `ProblemDetailsDto`, outside the success envelope. |

### C. Trace the contract back into React

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/frontend/src/lib/api.ts`](../../apps/frontend/src/lib/api.ts) | Modified | `login()` accepts `LoginRequestDto`; both credential calls expect `ApiResponse<AccessTokenResponseDto>`. `errorKey()` reads `ProblemDetailsDto`. |
| [`apps/frontend/src/features/auth/profile.ts`](../../apps/frontend/src/features/auth/profile.ts) | Modified | `useProfile()` reads the shared profile response, replacing the duplicate client interface. |
| [`apps/frontend/src/features/auth/Account.tsx`](../../apps/frontend/src/features/auth/Account.tsx) | Modified | Accepts the same profile DTO and treats status-only calls as `void`. |
| [`apps/frontend/src/features/auth/VerifyEmail.tsx`](../../apps/frontend/src/features/auth/VerifyEmail.tsx) | Created | Moves verification into its own screen. `safeParse()` checks the fragment with the same schema as Express before enabling confirmation. |
| [`apps/frontend/src/features/auth/Forms.tsx`](../../apps/frontend/src/features/auth/Forms.tsx) | Modified | Derives form validation from the shared schemas and maps field failures to local translations. Registration omits `language` from editable fields and adds it to the submitted DTO. |
| [`apps/frontend/src/App.tsx`](../../apps/frontend/src/App.tsx) | Modified | Passes the current language to registration, types the preference update and loads verification on demand so the main bundle need not load Zod. |

**Follow one field:** `LoginForm` uses `loginRequestSchema` through
`zodResolver`. The client sends `rememberMe` in `LoginRequestDto`. The
`/auth/login` controller runs `.parse()` again, so even a direct HTTP caller
who omits the field gets `false`. `auth.login()` uses it to set the session
expiry. `issue()` writes expiry and refresh credentials to the cookie and
returns only `accessToken` in JSON. The client stores that token in memory.
TypeScript checks both applications, but the explicit mapping is what prevents
extra service fields from reaching the browser.

### D. Verify the boundary and carry the rule forward

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/backend/tests/auth.integration.test.ts`](../../apps/backend/tests/auth.integration.test.ts) | Modified | Checks trimmed names, normalized email, default Polish, the exact registration response and the absence of refresh credentials in the refresh response. |
| [`apps/frontend/e2e/auth.spec.ts`](../../apps/frontend/e2e/auth.spec.ts) | Modified | Enters an invalid email, checks the translated feedback, then completes registration and verification against the real API. |
| [`docs/backend-architecture.md`](../backend-architecture.md#shared-http-contracts) | Modified | Records the request-validation and explicit-response-mapping rules for future features. |
| [`docs/frontend-architecture.md`](../frontend-architecture.md#state-and-data-flow) | Modified | Explains how to reuse schemas while keeping form presentation and language-specific feedback in React. |
| [`README.md`](../../README.md#workspace) | Modified | Adds the contracts package to the workspace map. |
| [`docs/walkthroughs/README.md`](README.md) | Modified | Connects the original authentication commit to this follow-up in the review order. |
| [`docs/progress.md`](../progress.md) | Modified | Links the 1.3 follow-up to this guide. |
| `AGENTS.md` | Modified locally | Records one file per DTO, feature-prefixed routes, controllers and services, and explicit mappings. |

**Follow-up verification:** `pnpm install --frozen-lockfile` resolved all
eight workspaces. After splitting the DTOs and extracting the controller,
`pnpm run check` passed formatting, lint, type checks, 4 fast tests and builds.
`pnpm run test:integration` passed all 6 tests. `PLAYWRIGHT_CHANNEL=chrome pnpm run test:browser`
passed the updated browser case (1/1) with Mailpit.

## Middleware and error handling follow-up

Read the middleware definitions first, then the registration order in the router and app.

| File | Change | Review focus |
| --- | --- | --- |
| `apps/backend/src/errors.ts` | Deleted | Its two responsibilities now live in separate files. |
| [`apps/backend/src/common/errors/api.error.ts`](../../apps/backend/src/common/errors/api.error.ts) | Created | Defines `ApiError` with a status, public message and stable code, independent of Express. |
| [`apps/backend/src/common/errors/unauthorized.error.ts`](../../apps/backend/src/common/errors/unauthorized.error.ts) | Created | `UnauthorizedError` extends `ApiError` so missing and invalid sessions share a status, public message and code. |
| [`apps/backend/src/modules/auth/services/auth.service.ts`](../../apps/backend/src/modules/auth/services/auth.service.ts), [`apps/backend/src/modules/auth/auth.controller.ts`](../../apps/backend/src/modules/auth/auth.controller.ts), [`apps/backend/src/modules/auth/services/tokens.service.ts`](../../apps/backend/src/modules/auth/services/tokens.service.ts) | Modified | Throw `UnauthorizedError` for invalid session state, a missing refresh cookie or a rejected JWT. |
| [`apps/backend/scripts/init-admin.ts`](../../apps/backend/scripts/init-admin.ts) | Modified | Uses the shared `ApiError` class to recognize expected failures. |
| [`apps/backend/src/common/middleware/error-handler.middleware.ts`](../../apps/backend/src/common/middleware/error-handler.middleware.ts) | Created | `problem()` translates Zod and JSON parser failures. `errorHandler` sends Problem Details or delegates if headers were already sent. |
| [`apps/backend/src/common/middleware/not-found.middleware.ts`](../../apps/backend/src/common/middleware/not-found.middleware.ts) | Created | Throws `ROUTE_NOT_FOUND` after all routes have been tried. |
| [`apps/backend/src/common/middleware/no-store.middleware.ts`](../../apps/backend/src/common/middleware/no-store.middleware.ts) | Created | Sets `Cache-Control: no-store` before the router's other checks. |
| [`apps/backend/src/common/middleware/require-origin.middleware.ts`](../../apps/backend/src/common/middleware/require-origin.middleware.ts) | Created | Compares the origin on non-GET requests with the configured frontend origin. |
| [`apps/backend/src/common/middleware/rate-limit.middleware.ts`](../../apps/backend/src/common/middleware/rate-limit.middleware.ts) | Created | `throttle(limit)` creates a per-IP limiter that forwards `RATE_LIMITED` to the global handler. |
| [`apps/backend/src/modules/auth/middleware/authorize.middleware.ts`](../../apps/backend/src/modules/auth/middleware/authorize.middleware.ts) | Created | `authorize()` depends on the auth service for JWT and live-session checks, so it belongs to the feature. |
| [`apps/backend/src/modules/auth/auth.routes.ts`](../../apps/backend/src/modules/auth/auth.routes.ts) | Modified | Applies the policies in order. Registration and resend reuse one `mailLimit` instance and therefore one quota. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Modified | Registers `notFound` after the routers and `errorHandler` last. |
| [`apps/backend/tests/tokens.test.ts`](../../apps/backend/tests/tokens.test.ts) | Modified | Imports the relocated token service for JWT expiry and signature checks. |
| [`apps/backend/tests/auth.integration.test.ts`](../../apps/backend/tests/auth.integration.test.ts) | Modified | Checks the `413` parser error, the `403` missing-origin response and its cache policy, and the distinct `401` codes for incorrect credentials and invalid tokens. |
| [`docs/backend-architecture.md`](../backend-architecture.md#middleware-and-errors), [`AGENTS.md`](../../AGENTS.md) | Modified | Record the placement and naming rules for new middleware. |

**Follow a rejected request:** `POST /api/v1/auth/refresh` without `Origin`
passes through `express.json()` in `app.ts` and `noStore` in `auth.routes.ts`.
`requireOrigin()` throws `ApiError`. Express skips `controller.refresh()` and
the database operation, then `errorHandler` sends `403 INVALID_ORIGIN` as
`application/problem+json` with `Cache-Control: no-store`.

**Verification:** `pnpm run check` passed formatting, lint, type checks, 4 fast
tests and builds. `pnpm run test:integration` passed all 6 tests. A separate
Supertest check confirmed that exhausting the registration quota blocks resend
with `429 RATE_LIMITED` while login still reaches input validation.

## Services and constants follow-up

Start with the units and policies, then read the public API at the bottom of
each service. For example, `PasswordService` exposes `hash` and `matches`;
both use the same private `derive()` function.

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/backend/src/common/constants/time.constants.ts`](../../apps/backend/src/common/constants/time.constants.ts) | Created | Defines millisecond conversions independently of any session or token lifetime. |
| [`apps/backend/src/common/constants/http.constants.ts`](../../apps/backend/src/common/constants/http.constants.ts), [`apps/backend/src/common/constants/database.constants.ts`](../../apps/backend/src/common/constants/database.constants.ts) | Created | Name the API prefix, request limit, rate-limit window and MongoDB duplicate-key code. |
| [`apps/backend/src/modules/auth/auth.constants.ts`](../../apps/backend/src/modules/auth/auth.constants.ts) | Created | Groups password, token, session and request-limit policies. The access token lifetime is shared by signing and verification. |
| [`apps/backend/src/modules/notifications/notifications.constants.ts`](../../apps/backend/src/modules/notifications/notifications.constants.ts), `apps/backend/src/modules/notifications/verification.ts` | Created constants, modified mailer (later deleted) | SMTP timeouts belong to notifications. Auth supplies the link lifetime so the text and database expiry agree. |
| [`apps/backend/src/modules/auth/services/passwords.service.ts`](../../apps/backend/src/modules/auth/services/passwords.service.ts), [`apps/backend/src/modules/auth/services/tokens.service.ts`](../../apps/backend/src/modules/auth/services/tokens.service.ts) | Moved and modified | `PasswordService` and `TokenService` group stateless functions. The caller supplies the signing key for each JWT operation. |
| [`apps/backend/src/modules/auth/services/auth.service.ts`](../../apps/backend/src/modules/auth/services/auth.service.ts) | Moved from `apps/backend/src/modules/auth/auth.service.ts`, modified | `AuthService.create()` binds per-app dependencies. The returned object lists the operations available to the controller and middleware. |
| [`apps/backend/src/server.ts`](../../apps/backend/src/server.ts), [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts), [`apps/backend/src/common/middleware/rate-limit.middleware.ts`](../../apps/backend/src/common/middleware/rate-limit.middleware.ts) | Modified | Apply shared HTTP settings. The server still reads environment values and builds the runtime signing key. |
| [`apps/backend/src/modules/auth/auth.routes.ts`](../../apps/backend/src/modules/auth/auth.routes.ts), [`apps/backend/src/modules/auth/auth.controller.ts`](../../apps/backend/src/modules/auth/auth.controller.ts), [`apps/backend/src/modules/auth/middleware/authorize.middleware.ts`](../../apps/backend/src/modules/auth/middleware/authorize.middleware.ts) | Modified | Wire the same `AuthServiceInstance` into the handlers and middleware. The router selects quotas; the controller uses the same cookie settings for issue and logout. |
| [`apps/backend/scripts/init-admin.ts`](../../apps/backend/scripts/init-admin.ts) | Modified | Calls `AuthService.initializeAdmin()` without constructing an HTTP application. |
| [`apps/backend/tests/tokens.test.ts`](../../apps/backend/tests/tokens.test.ts), [`apps/backend/tests/auth.integration.test.ts`](../../apps/backend/tests/auth.integration.test.ts), [`apps/frontend/e2e/auth.spec.ts`](../../apps/frontend/e2e/auth.spec.ts) | Modified | Check the 15-minute JWT boundary, session lifetimes, 24-hour database expiry and the duration in the delivered message. |
| [`AGENTS.md`](../../AGENTS.md), [`docs/backend-architecture.md`](../backend-architecture.md#services-and-constants) | Modified | Record the conventions for subsequent modules. |

**Verification:** `pnpm run check` passed formatting, lint, type checks, 4 fast
tests and builds. `pnpm run test:integration` passed 6 tests.
`PLAYWRIGHT_CHANNEL=chrome pnpm run test:browser` passed 1 test with Mailpit.
A separate Node check verified password hashes in both directions between
the previous and refactored services.

## Users module follow-up

### 1. Give user records one owner

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/backend/src/modules/users/users.constants.ts`](../../apps/backend/src/modules/users/users.constants.ts) | Created | Owns active status and role names so users can enforce account rules without importing auth. |
| [`apps/backend/src/modules/auth/auth.constants.ts`](../../apps/backend/src/modules/auth/auth.constants.ts) | Modified | Moves `AccountConstants` to users. Session and credential policies stay in auth. |
| [`apps/backend/src/modules/users/services/users.service.ts`](../../apps/backend/src/modules/users/services/users.service.ts) | Created | `UsersService.create(User)` binds the model. Compare `findById()` and `findByEmail()` with `findLoginCredentials()`, the only lookup that requests the password hash. `createUser()` handles duplicate emails, `profile()` maps six public fields, and conditional writes enforce status and verification rules. |

### 2. Inject users into authentication and HTTP handlers

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/backend/src/modules/auth/services/auth.service.ts`](../../apps/backend/src/modules/auth/services/auth.service.ts) | Modified | Uses the injected users service for account operations. Auth prepares password hashes and verification data, sends links and manages `Session` directly. |
| [`apps/backend/scripts/init-admin.ts`](../../apps/backend/scripts/init-admin.ts) | Modified | Builds the users service for `initializeAdmin()` so the CLI shares account creation without requiring an HTTP server. |
| [`apps/backend/src/modules/users/users.controller.ts`](../../apps/backend/src/modules/users/users.controller.ts) | Created | Reads the authenticated subject, validates language changes and returns the profile or a `204`. |
| [`apps/backend/src/modules/auth/auth.controller.ts`](../../apps/backend/src/modules/auth/auth.controller.ts) | Modified | Transfers both profile handlers to the users controller while retaining login and cookie handling. |
| [`apps/backend/src/modules/auth/auth.routes.ts`](../../apps/backend/src/modules/auth/auth.routes.ts) | Modified | Registers only auth controller handlers. Scopes cache and origin middleware so the users router can apply its own policies. |
| [`apps/backend/src/modules/users/users.routes.ts`](../../apps/backend/src/modules/users/users.routes.ts) | Created | `usersRouter()` registers `GET /users/me` and `PATCH /users/me` with the users controller. Reads require a bearer token; writes also require a live session. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Modified | `createApp()` constructs users first, injects it into auth, and mounts both routers under `/api/v1`. It supplies the authorization handlers to `usersRouter()` so the users module never imports auth. |
| [`apps/frontend/src/App.tsx`](../../apps/frontend/src/App.tsx), [`apps/frontend/src/features/auth/profile.ts`](../../apps/frontend/src/features/auth/profile.ts) | Modified | `changeLanguage` writes to `/users/me` and invalidates `profileKey`. `useProfile()` reloads the same resource. |

**Trace a preference change:** `PATCH /api/v1/users/me` passes through the JSON
parser in `app.ts`, then `noStore`, `requireOrigin()` and `requireLiveSession`
in `users.routes.ts`. `app.ts` creates the last handler with
`authorize(auth, { live: true })`. The middleware verifies the JWT, checks
the session in MongoDB and stores the identity in `res.locals`. In
`users.controller.ts`, `setLanguage()` validates the body and passes the
authenticated ID to `users.setLanguage()`. Its `User.updateOne()` matches
both ID and active status in the same write. Success returns `204`; if the
account was deactivated, the global error handler returns `401` and the
saved language stays unchanged.

### 3. Verify the boundary

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/backend/tests/auth.integration.test.ts`](../../apps/backend/tests/auth.integration.test.ts) | Modified | Checks that ordinary lookups exclude credentials, valid preferences persist, and inactive accounts cannot read or change profiles. Covers administrator provisioning, removal of the old routes, authorization, origin checks and cache headers. |
| [`docs/api.md`](../api.md#current-user-endpoints) | Modified | Documents both current-user operations and their access requirements. |
| [`docs/backend-architecture.md`](../backend-architecture.md#authentication-and-users) | Modified | Records ownership of user data and the direction of dependencies. |
| [`docs/progress.md`](../progress.md) | Modified | Links the module split to task 1.3. |

Before the route move, `pnpm run test:integration` passed 7 tests in 2 files
and `PLAYWRIGHT_CHANNEL=chrome pnpm run test:browser` passed 1/1 with Mailpit.

After the route move, `pnpm run check` passed formatting, lint, type checks,
4 fast tests and builds. A Node check found no import cycles in 25 backend
source files. `pnpm run test:integration` could not start MongoDB because
Docker was unresponsive, also blocking the Mailpit browser suite. A Supertest
check with in-memory models verified both new paths, the old paths' `404`
responses, origin and session checks, and cache headers. A Chrome check
with a mocked API confirmed the profile read, language update and refetch.

## Email notifications follow-up

### A. Define the event boundary

| File | Change | Review focus |
| --- | --- | --- |
| [`docs/decisions/003-awaited-application-events.md`](../decisions/003-awaited-application-events.md) | Created | Explains why the API waits for one required listener and what happens if delivery fails after the database write. |
| [`apps/backend/src/common/events/async-event-bus.ts`](../../apps/backend/src/common/events/async-event-bus.ts) | Created | `AsyncEventBus.create()` captures a typed listener map. `emit()` awaits the selected listener and propagates failures. |
| [`apps/backend/src/modules/auth/events/email-verification-requested.event.ts`](../../apps/backend/src/modules/auth/events/email-verification-requested.event.ts) | Created | Defines `AuthEvents` and the read-only payload: email, language, token and lifetime. Keep this sensitive contract inside the API. |
| [`apps/backend/src/events/application.events.ts`](../../apps/backend/src/events/application.events.ts) | Created | Collects feature event types for registration at startup. Auth only needs its own map. |

### B. Build the message and transport

| File | Change | Review focus |
| --- | --- | --- |
| [`.env.example`](../../.env.example), [`apps/backend/src/config/smtp.config.ts`](../../apps/backend/src/config/smtp.config.ts) | Modified example, created schema | Show Mailpit defaults and parse host, port, secure mode and sender. The string `false` becomes boolean `false`. |
| [`apps/backend/src/modules/notifications/templates/email-template.types.ts`](../../apps/backend/src/modules/notifications/templates/email-template.types.ts) | Created | Every template returns subject and text, with optional HTML. |
| [`apps/backend/src/modules/notifications/templates/email-verification/email-verification.types.ts`](../../apps/backend/src/modules/notifications/templates/email-verification/email-verification.types.ts) | Created | Both languages accept the same link and hour count. A separate type file keeps renderers independent of the language selector. |
| [`apps/backend/src/modules/notifications/templates/email-verification/pl.ts`](../../apps/backend/src/modules/notifications/templates/email-verification/pl.ts), [`apps/backend/src/modules/notifications/templates/email-verification/en.ts`](../../apps/backend/src/modules/notifications/templates/email-verification/en.ts) | Created | Render localized verification messages. Compare Polish `Intl.PluralRules` with the English singular and plural. |
| [`apps/backend/src/modules/notifications/templates/email-verification/email-verification.template.ts`](../../apps/backend/src/modules/notifications/templates/email-verification/email-verification.template.ts) | Created | `render()` selects the locale. TypeScript checks that every supported language has a renderer. |
| [`apps/backend/src/modules/notifications/errors/email-delivery.error.ts`](../../apps/backend/src/modules/notifications/errors/email-delivery.error.ts), [`apps/backend/src/modules/notifications/services/email.service.ts`](../../apps/backend/src/modules/notifications/services/email.service.ts) | Created | `EmailService.create()` reuses one Nodemailer transport. `send()` checks recipient acceptance and discards potentially sensitive transport details. |
| [`apps/backend/src/modules/notifications/listeners/email-verification-requested.listener.ts`](../../apps/backend/src/modules/notifications/listeners/email-verification-requested.listener.ts) | Created | Builds the fragment link, selects a template and maps `EmailDeliveryError` to the verification-specific `503` response. |
| `apps/backend/src/modules/notifications/verification.ts` | Deleted | The listener, templates and transport replace the combined mailer. |

### C. Connect the features

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/backend/src/modules/auth/services/auth.service.ts`](../../apps/backend/src/modules/auth/services/auth.service.ts) | Modified | `register()` and `resend()` await the event after persistence. Auth owns token generation, digest and lifetime; it has no notification imports. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Modified | `createApp()` binds the listener to the injected email service and frontend origin, then gives the publisher to auth. |
| [`apps/backend/src/server.ts`](../../apps/backend/src/server.ts) | Modified | Parses SMTP configuration and supplies the real `EmailService` to the app. |
| [`docs/backend-architecture.md`](../backend-architecture.md#notifications-and-application-events), [`docs/development.md`](../development.md#local-email-with-mailpit), [`docs/progress.md`](../progress.md) | Modified | Document module ownership, local SMTP configuration and the milestone extension. |

**Trace a resend:** `POST /api/v1/auth/resend-verification` passes the origin,
live-session and shared mail-rate checks in `auth.routes.ts`.
`resendVerification()` in `auth.controller.ts` passes the authenticated ID
to `auth.resend()`. `users.replaceEmailVerification()` conditionally replaces
the digest and expiry in MongoDB. If there is no eligible account, the
controller returns `204` without sending. Otherwise `emit()` awaits
`handleEmailVerificationRequested()`, which renders the link and calls
`emailService.send()`. SMTP acceptance leads to `204`. Rejection reaches
`errorHandler` as `503 MAIL_UNAVAILABLE`. The previous link stays invalid;
another resend can issue a fresh one.

### D. Verify delivery and recovery

| File | Change | Review focus |
| --- | --- | --- |
| [`apps/backend/tests/async-event-bus.test.ts`](../../apps/backend/tests/async-event-bus.test.ts) | Created | Exercises delayed completion, isolated registrations, synchronous throws and rejected promises. |
| [`apps/backend/tests/email-verification.template.test.ts`](../../apps/backend/tests/email-verification.template.test.ts) | Created | Checks both languages, plural forms and dynamic links. |
| [`apps/backend/tests/email.service.test.ts`](../../apps/backend/tests/email.service.test.ts) | Created | Checks SMTP settings, transport reuse, HTML support, rejected recipients and safe error messages. |
| [`apps/backend/tests/email-verification-requested.listener.test.ts`](../../apps/backend/tests/email-verification-requested.listener.test.ts) | Created | Checks recipient, language, fragment-only token placement and selective error mapping. |
| [`apps/backend/tests/auth.integration.test.ts`](../../apps/backend/tests/auth.integration.test.ts) | Modified | Uses the rendered message to verify the credential. Two app instances share a database and signing key but simulate different delivery outcomes to exercise `503`, replacement and recovery. |

**Verification:** `pnpm run check` passed formatting, lint, type checks,
15 fast tests and builds. `pnpm run test:integration` could not start a
Testcontainers runtime: 8 API tests were skipped and the rollback test failed
at container startup. The same Docker dependency blocked the Mailpit browser
suite. A separate `node --conditions=development --input-type=module` check
used Supertest, in-memory models and real Nodemailer against a temporary
loopback SMTP server. It passed registration (`201`/`503`), login, resend
(`204`/`503`), link replacement, verification and the verified-account no-op.

## 1. Read the contract before the implementation

| File | Change | What it contributes |
| --- | --- | --- |
| [`docs/api.md`](../api.md) | Modified | The authentication and current user tables define inputs, success responses, origin checks and which endpoints require a live session. Compare `GET /users/me` with `PATCH /users/me`. |
| [`docs/database-design.md`](../database-design.md) | Modified | Explains why verification data belongs to a user while the rotating credential belongs to a session. A conditional update can consume either token in a single document write. |
| [`.env.example`](../../.env.example) | Modified | Adds `FRONTEND_ORIGIN` for browser origin checks and verification links. Documents the optional local signing key without storing a secret. |
| [`apps/backend/package.json`](../../apps/backend/package.json) | Modified | Adds `jose` for JWTs, `cookie` for parsing, `express-rate-limit` for throttling and Nodemailer for SMTP. Adds `admin:init` and test dependencies for operating against real MongoDB. |
| [`apps/frontend/package.json`](../../apps/frontend/package.json) | Modified | Adds routing, Axios, TanStack Query, React Hook Form with Zod, i18next, icons and Inter. The Playwright script loads the root environment before browser tests. |
| [`pnpm-lock.yaml`](../../pnpm-lock.yaml) | Modified | Pins the versions behind these API and UI choices. Compare the backend and frontend `importers` to see which process needs each dependency. |

## 2. Establish persistence and credential rules

| File | Change | What it contributes |
| --- | --- | --- |
| [`packages/database/src/auth.ts`](../../packages/database/src/auth.ts) | Created | Defines Mongoose `User` and `Session` schemas. `initAuthModels(connection)` binds them to the caller's connection and awaits index creation before traffic arrives. |
| [`packages/database/src/index.ts`](../../packages/database/src/index.ts) | Modified | Re-exports `initAuthModels` and `AuthModels` beside `connectDatabase()`. The API can use the package's public interface with either a development or test connection. |
| `apps/backend/src/errors.ts` | Created, later split | See the [middleware and error handling follow-up](#middleware-and-error-handling-follow-up) for the current error class and handler. |
| `apps/backend/src/modules/auth/schemas.ts` | Created, later split | Now in the shared request DTOs. [Registration](../../packages/contracts/src/auth/dto/register-request.dto.ts) rejects an injected `role`, normalizes email, defaults language to `pl` and leaves passwords untrimmed. |
| [`apps/backend/src/modules/auth/services/passwords.service.ts`](../../apps/backend/src/modules/auth/services/passwords.service.ts) | Created as `apps/backend/src/modules/auth/passwords.ts`, later moved | `PasswordService.hash()` uses a fresh salt and asynchronous Node `scrypt`. `matches()` performs a derivation even for unknown addresses and compares equal-length keys with `timingSafeEqual`. |
| [`apps/backend/src/modules/auth/services/tokens.service.ts`](../../apps/backend/src/modules/auth/services/tokens.service.ts) | Created as `apps/backend/src/modules/auth/tokens.ts`, later moved | `TokenService.generateOpaqueToken()` generates 32 random bytes; `digest()` hashes opaque tokens. `signAccessToken()` and `verifyAccessToken()` handle 15-minute HS256 JWTs, including issuer, audience, user ID (`sub`), session ID (`sid`) and role. |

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
| `apps/backend/src/modules/notifications/verification.ts` | Created, later deleted | See the [email notifications follow-up](#email-notifications-follow-up) for the listener, templates and transport that replaced this mailer. |
| [`apps/backend/src/modules/auth/service.ts`](../../apps/backend/src/modules/auth/services/auth.service.ts) | Created, later renamed | `AuthService.create()` accepts a users service, session model, key and event publisher. Its methods coordinate hashing, account checks, session writes and verification requests. `initializeAdmin()` shares account creation with a different, fixed role. |
| [`apps/backend/src/modules/auth/routes.ts`](../../apps/backend/src/modules/auth/auth.routes.ts) | Created, later split | `authRouter()` checks the origin and applies rate limits. `authorize()` enforces bearer, role and optional live-session checks before dispatch to the auth controller. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Modified | `createApp(options?)` mounts a 16 KB JSON parser and the router under `/api/v1` when dependencies are supplied. Unknown routes now throw `ApiError`; `errorHandler` runs last. Health tests can still call `createApp()` alone. |
| [`apps/backend/src/server.ts`](../../apps/backend/src/server.ts) | Modified | The startup code validates API settings, connects, initializes models and passes the signing key, origin and mailer into `createApp`. A missing local key generates a fresh one; production requires `JWT_SECRET`. |
| [`apps/backend/scripts/init-admin.ts`](../../apps/backend/scripts/init-admin.ts) | Created | Reads `ADMIN_*` values, reuses `registerRequestSchema.safeParse()` and calls `initializeAdmin()` with the users service. Closes the connection in `finally`. It creates a verified administrator and rejects an existing email instead of promoting a patient. |

**Why inject the email service?** The API integration test captures the
rendered verification link in memory. The browser test starts `server.ts`,
so the same listener sends a real message through Nodemailer to Mailpit.

## 4. Set up browser state before reading the screens

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/frontend/src/locales/pl.ts`](../../apps/frontend/src/locales/pl.ts) | Created | Defines the default interface, field feedback and translations for stable API error codes. Components request keys rather than displaying server error text. |
| [`apps/frontend/src/locales/en.ts`](../../apps/frontend/src/locales/en.ts) | Created | Provides the English equivalents. `typeof pl` makes missing translation keys a TypeScript error. |
| [`apps/frontend/src/lib/i18n.ts`](../../apps/frontend/src/lib/i18n.ts) | Created | Connects both dictionaries to React through `initReactI18next`. Reads the guest language from `localStorage` and falls back to Polish. |
| [`apps/frontend/src/lib/api.ts`](../../apps/frontend/src/lib/api.ts) | Created | Exports the shared query client, `publicApi` and authenticated `api`. The latter attaches the in-memory bearer token. `refresh()`, `switchAccount()` and the interceptors coordinate rotation, one retry and account changes. |
| [`apps/frontend/src/features/auth/profile.ts`](../../apps/frontend/src/features/auth/profile.ts) | Created | `useProfile()` queries `/users/me` under `profileKey`. It turns `UNAUTHORIZED` into a guest (`null`), preserves other failures for the UI and refreshes signed-in profiles on window focus. |
| [`apps/frontend/src/main.tsx`](../../apps/frontend/src/main.tsx) | Modified | Loads Inter and translations. `QueryClientProvider` and `BrowserRouter` put the shared cache and URL navigation above `App`, so every screen uses the same instances. |

In `lib/api.ts`, distinguish `undefined` (the tab has not yet tried to
restore the session) from `null` (signed out). `pendingRefresh` shares one
promise among concurrent requests in the tab. `withCookieLock()` uses Web
Locks when available to serialize cookie changes across tabs. `BroadcastChannel`
announces login or logout, without broadcasting the access token.

## 5. Follow the visible interaction

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/frontend/src/features/auth/Account.tsx`](../../apps/frontend/src/features/auth/Account.tsx) | Created | `Problem` maps errors to translated feedback. `Account` displays profile state, requests a replacement link, checks administrator access and handles logout. Verification now lives in `VerifyEmail.tsx`. |
| [`apps/frontend/src/features/auth/Forms.tsx`](../../apps/frontend/src/features/auth/Forms.tsx) | Created | `Field` associates labels, hints and password visibility controls. `RegisterForm` and `LoginForm` use React Hook Form with `zodResolver`, submit through the clients above and surface failures through `Problem`. |
| [`apps/frontend/src/assets/clinic.svg`](../../apps/frontend/src/assets/clinic.svg) | Created | Supplies the local dental-clinic illustration. It is decorative, so the surrounding UI remains understandable without it. |
| [`apps/frontend/src/App.module.scss`](../../apps/frontend/src/App.module.scss) | Modified | Extends the initial palette into surface, action, focus and error styles. The desktop illustration and form sit side by side; narrow screens prioritize the form. |
| [`apps/frontend/src/App.tsx`](../../apps/frontend/src/App.tsx) | Modified | Composes the above pieces. `/` selects login or account from `useProfile()`, `/register` loads the registration form and `/verify-email` shows verification. Language changes update guest storage or call `PATCH /users/me` and invalidate the profile. |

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
2. **HTTP boundary.** `createApp()` in `app.ts` parses JSON. `authRouter()` in `auth.routes.ts` sets `Cache-Control: no-store`, checks `Origin` and applies `mailLimit`. Then `controller.register()` in `auth.controller.ts` runs `registerRequestSchema.parse(req.body)` and passes the parsed DTO to `auth.register()`.
3. **Account write.** `register()` in `auth.service.ts` calls `prepareAccount()` to hash the password, then generates a token. `prepareVerification()` supplies its digest and 24-hour expiry. `users.createUser()` receives the fixed `patient` role and writes the document with `User.create()`; a duplicate email becomes `409 EMAIL_IN_USE`.
4. **Delivery and rendering.** `register()` awaits `EmailVerificationRequested`. The listener renders the localized link and waits for `emailService.send()`. On success the controller returns `201` with `data.emailVerified: false`. `RegisterForm` sets `recipient` and renders the inbox instructions. If SMTP fails after the write, the account exists; `503 MAIL_UNAVAILABLE` directs the patient to sign in and request another link.
5. **Explicit confirmation.** The link opens `/verify-email#<token>`. `VerifyEmail` reads `useLocation().hash`. Only the button sends `POST /api/v1/auth/verify-email`, so fetching the page alone does not consume the link.
6. **Single-use update.** `verifyEmail()` sends the digest to `users.markEmailVerified()`. One `User.updateOne()` checks the digest, deadline, active status and unverified flag, sets `emailVerified` and removes both verification fields. The first matching request returns `204`; reuse returns `422 INVALID_LINK`. The component refreshes a signed-in profile and replaces the URL to remove the token.

## Execution flow B: sign in, reload and sign out

1. `LoginForm` calls `login()` in `lib/api.ts`. After the origin and rate-limit checks in `auth.routes.ts`, the `/auth/login` controller validates credentials and passes them plus the user agent to `auth.login()`. `users.findLoginCredentials()` selects the hash for an active account. Auth calls `PasswordService.matches()` even if no account matched. Unverified patients may sign in.
2. `Session.create()` records the user, device, refresh digest and fixed expiry: 24 hours or 30 days with **Remember me**. `TokenService.signAccessToken()` includes the user ID, session ID and role. `issue()` returns the access JWT as JSON and sets the opaque refresh value in the `Secure`, `HttpOnly`, `SameSite=Strict` `__Host-dentcore` cookie.
3. `switchAccount()` stores the JWT in memory and resets the profile query. `useProfile()` requests `GET /users/me`; `authorize()` verifies the JWT and writes the identity to `res.locals`. The users controller calls `users.profile()` to select the active account's public fields. `App` now renders `Account`.
4. On reload, the access token is gone. The request interceptor calls `refresh()` before fetching the profile. The browser supplies the cookie. `auth.refresh()` uses `Session.findOneAndUpdate()` to match the old digest, no revocation and a future expiry, replacing the digest in that same write. Only one competing request can match. `users.getActiveById()` then loads the current role for a new JWT.
5. For an eligible `401`, the response interceptor can refresh and replay **once** through `publicApi`, which has no retry interceptor. `sessionVersion` prevents replay across an account change. A rejected refresh clears the local session.
6. `Account` calls `logout()`. The API revokes the matching session and clears the cookie. `switchAccount(null)` clears the local profile and the tab broadcasts logout. A later refresh fails even if the old cookie is supplied manually.

## Execution flow C: where access is enforced

Follow `GET /api/v1/admin/access` in `auth.routes.ts`. `Account` asks for this
check only for an administrator, but a direct request still goes through
`authorize(auth, { role: AccountConstants.ADMIN_ROLE, live: true })`:

| Request | Decision | Response |
| --- | --- | --- |
| Missing or invalid JWT | `authorize()` or `TokenService.verifyAccessToken()` rejects the identity. | `401` |
| Valid patient JWT | The signed role fails the administrator check. | `403 FORBIDDEN` |
| Administrator JWT with a revoked or expired session | `requireLiveSession()` cannot match the user, session and validity conditions. | `401` |
| Administrator JWT with a matching live session | Middleware calls `next()` and the controller grants panel access. | `204` |

Compare this with `GET /users/me`: it reads the active user but skips the
session lookup. A previously issued JWT can still authorize that ordinary
read until it expires. The logout integration case deliberately checks both
the permitted read and the immediately rejected `PATCH /users/me`.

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
