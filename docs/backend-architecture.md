# Backend architecture

The Express API is a modular monolith organized by feature. It shares business
rules and persistence code with the [independent scheduler](decisions/001-automatic-completion.md).
The following decisions describe the planned structure.

## Accepted decisions

| ID | Decision | Rationale |
| --- | --- | --- |
| BE-01 | Use selective repositories. | Keep simple queries direct. Give complex or reused operations a name and a single implementation. |
| BE-02 | Inject dependencies manually through constructors or factory functions. | Make dependencies visible and allow tests to supply a clock or email sender. |
| BE-03 | Validate incoming requests with Zod. | Validate untrusted data at runtime and infer TypeScript types from the same schemas. |
| BE-04 | Mount the [REST API](api.md) under `/api/v1`. | Give clients an explicit version for the first API contract. |
| BE-05 | Use `treatments` for the catalogue of dental services. | Distinguish a bookable treatment from an application service that coordinates a use case. |
| BE-06 | Share HTTP contracts through `@dentcore/contracts`. | The API and frontend agree on request validation and public response shapes independently of database models. |
| BE-07 | Use [awaited application events](decisions/003-awaited-application-events.md) for verification requests. | Keep delivery outside auth while allowing SMTP failure to reach the HTTP request. |

## Module boundaries

| Module under `apps/backend/src/modules` | Responsibility |
| --- | --- |
| `auth` | Registration and verification workflows, login, authorization, password recovery, tokens, and sessions |
| `users` | Account creation, lookups, active status, profiles, preferences, and user persistence, including deactivation, reactivation, and deletion |
| `catalogue` | Public, localized view of active dentists and the treatments they offer |
| `dentists` | Dentist profiles, weekly shifts, and treatment and specialization assignments |
| `treatments` | Catalogue, prices, durations, translations, and deactivation |
| `specializations` | Shared catalogue of professional specializations |
| `appointments` | Booking, rescheduling, cancellation, attendance corrections, and internal notes |
| `availability` | Calculate openings for a dentist, treatment, and date range |
| `time-off` | Manage absences and check for conflicting visits |
| `notifications` | Prepare localized emails and coordinate delivery |

Use feature-prefixed files in each backend module:

- `<feature>.routes.ts` registers only its own controller's endpoints and
  applies middleware in order.
- `<feature>.controller.ts` parses requests, calls the service and writes
  HTTP responses, including cookies and status codes.
- `services/<feature>.service.ts` coordinates business rules and persistence.
  Keep supporting services in the same directory. For example, login calls
  `PasswordService.matches()` and then `TokenService.signAccessToken()`.

### Public catalogue

[CatalogueService](../apps/backend/src/modules/catalogue/services/catalogue.service.ts)
reads dentists, treatments and specializations together for the
[public catalogue](api.md#public-catalogue). The clinic is small enough to
return all compatible choices in one response. This keeps both selection
paths consistent without storing a second list of assignments on treatments.
The [seed command](../README.md#browse-the-fictional-clinic) runs separately
from server startup so starting the API never adds fictional records.

### Authentication and users

[createApp()](../apps/backend/src/app.ts) binds the `User` model to
[UsersService](../apps/backend/src/modules/users/services/users.service.ts),
then injects that instance and the `Session` model into `AuthService.create()`.
Dependencies run from `auth` to `users`. The users module never imports auth.

Auth hashes passwords, issues verification tokens and publishes verification requests.
Users persists the hashes and performs conditional updates, so two requests
cannot consume the same verification link. Only `findLoginCredentials()`
selects the password hash. `profile()` explicitly maps public fields.

[auth.routes.ts](../apps/backend/src/modules/auth/auth.routes.ts) registers
the auth controller's endpoints. [users.routes.ts](../apps/backend/src/modules/users/users.routes.ts)
owns `GET /users/me` and `PATCH /users/me`. `createApp()` passes two
authorization handlers into `usersRouter()` so the users module can apply
auth policies without importing auth. Both methods require a valid access
token and an active user. Changing preferences also requires a live session
and the configured frontend origin.

### Notifications and application events

After a successful account write, auth awaits `EmailVerificationRequested`.
[createApp()](../apps/backend/src/app.ts) registers the
[verification listener](../apps/backend/src/modules/notifications/listeners/email-verification-requested.listener.ts)
once per application. Only that listener knows the verification URL and how
delivery failure maps to `503 MAIL_UNAVAILABLE`. It renders a localized
template and calls [EmailService](../apps/backend/src/modules/notifications/services/email.service.ts),
which owns the Nodemailer transport. `server.ts` validates SMTP settings
before constructing the service.

Keep event types with their publisher. Extend `ApplicationEvents` with
additional feature maps when needed. For a new email type, add a directory
under `modules/notifications/templates/` with typed parameters, one renderer
per language and a `Record<Language, Renderer>` mapping. Templates return
subject and plain text, with optional HTML. Keep sensitive payloads out of
logs and shared HTTP contracts.

## Services and constants

Define service operations as named functions and keep private helpers at
module scope. List the public operations on a PascalCase object at the bottom
of each service file and export it as the default. For example,
[PasswordService](../apps/backend/src/modules/auth/services/passwords.service.ts)
exposes `hash` and `matches` while keeping `derive` private.
[AuthService.create()](../apps/backend/src/modules/auth/services/auth.service.ts)
binds dependencies per app instance so a test can supply its own users
service, session model, signing key and event publisher.

Put reusable values in `common/constants/` and feature policies in
`modules/<feature>/<feature>.constants.ts`. Use descriptive `as const` objects
with `UPPER_SNAKE_CASE` properties and explicit units. For example,
[TimeConstants.DAY_MS](../apps/backend/src/common/constants/time.constants.ts)
is a unit conversion; [SessionConstants.REMEMBER_ME_TTL_MS](../apps/backend/src/modules/auth/auth.constants.ts)
is an authentication policy. Leave obvious literals inline. Read environment
settings and secrets at startup.

## Middleware and errors

Name middleware files `*.middleware.ts`. Under `apps/backend/src`, put
reusable HTTP behavior in `common/middleware/` and feature-specific checks in
`modules/<feature>/middleware/`. For example, `throttle()` can limit any
endpoint, while `authorize()` needs the auth service to verify tokens and
check live sessions. The router chooses where each policy applies and
which routes share a rate limit.

Throw [ApiError](../apps/backend/src/common/errors/api.error.ts) for expected
failures with a public message and stable code. A missing or invalid session
uses [UnauthorizedError](../apps/backend/src/common/errors/unauthorized.error.ts)
(`401 UNAUTHORIZED`). Incorrect login credentials use `401 INVALID_CREDENTIALS`.
After the routers, `createApp()`
registers `notFound` and then the [global error handler](../apps/backend/src/common/middleware/error-handler.middleware.ts).
The handler converts API errors, Zod failures and JSON parser errors to
[Problem Details](api.md#api-03--errors) and hides unexpected error details.

## Shared HTTP contracts

A data transfer object (DTO) describes the data crossing the API boundary.
Keep one DTO per `*.dto.ts` file in `packages/contracts/src/<feature>/dto/`.
Use `common/dto/` for cross-feature envelopes. Export public contracts from
the [package entry point](../packages/contracts/src/index.ts).

1. Keep a strict Zod request schema and its inferred DTO together, as in
   [login-request.dto.ts](../packages/contracts/src/auth/dto/login-request.dto.ts).
   `z.infer` gives the service the **parsed** values,
   including defaults. Parse every request on the server even when the form
   uses the same schema.
2. Define response DTOs as TypeScript interfaces. Explicitly map the public
   fields from the service result. Type annotations check code at compile
   time; they do not remove extra fields from a JavaScript object.
3. Wrap successful JSON in `ApiResponse<T>`. A `204` has no body and errors
   use `ProblemDetailsDto` directly. Keep cookies, internal session results
   and Mongoose documents inside the backend.

For example, `login()` returns internal `SessionCredentials`. The `issue()`
controller helper writes a cookie and sends just `accessToken` in
`ApiResponse<AccessTokenResponseDto>`. Adding a field to the internal result
does not add it to the response.

## Dependencies and persistence

At startup, the backend creates the dependencies and passes them to the
modules that need them. Assemble the Express application separately from
starting the HTTP listener so integration tests can use the same setup.

- `packages/domain` contains rules such as cancellation deadlines, occupied
  time units, and valid status transitions. It depends on neither Express nor
  Mongoose.
- `packages/database` owns Mongoose models, indexes, transaction helpers, and
  shared database operations. It can use domain types and rules.
- `packages/config` validates settings shared by the server applications.
  Settings used only by the API, such as JWT configuration, stay in the API.

The API and scheduler depend on the shared packages. Neither application
imports the other's internals, and packages never import applications.

For example, the treatments module can use an injected model for a simple
catalogue lookup. A conditional update that moves an appointment and replaces
its occupied units is a good candidate for a named repository operation.
The application service decides whether the move is allowed and which writes
must commit together. The repository handles the MongoDB operation.

## Request flow: booking a visit

1. The router matches the request. Middleware authenticates the caller and
   checks the [current session](decisions/002-authentication-and-session-management.md#sensitive-actions).
2. Zod validates the request parameters, query, and body. A thin controller
   passes the validated input and authenticated identity to the application service.
3. The application service enforces permissions and [booking rules](business-rules.md#br-05--validation-and-automatic-confirmation).
   It obtains the treatment price and duration from the catalogue and uses
   the domain rules to calculate the end time and occupied units.
4. The service coordinates the [transaction](database-design.md#db-06--transactions-and-time-off).
   It rechecks current availability before writing. Unique indexes enforce
   the final overlap constraints.
5. After commit, the service triggers the confirmation email. The controller
   returns the booking response. A rejected reservation sends no confirmation.

The central error handler translates validation failures, authorization
failures, and booking conflicts into HTTP responses. Domain rules do not
depend on HTTP status codes or Express request objects.
