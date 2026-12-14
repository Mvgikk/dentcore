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

## Module boundaries

| Module under `apps/backend/src/modules` | Responsibility |
| --- | --- |
| `auth` | Registration, login, verification, password recovery, tokens, and session management |
| `users` | Profiles, preferences, deactivation, reactivation, and account deletion |
| `dentists` | Dentist profiles, weekly shifts, and treatment and specialization assignments |
| `treatments` | Catalogue, prices, durations, translations, and deactivation |
| `specializations` | Shared catalogue of professional specializations |
| `appointments` | Booking, rescheduling, cancellation, attendance corrections, and internal notes |
| `availability` | Calculate openings for a dentist, treatment, and date range |
| `time-off` | Manage absences and check for conflicting visits |
| `notifications` | Prepare localized emails and coordinate delivery |

Keep routes, request schemas, controllers, and application services together
in their feature module. Shared Express middleware and the central error
handler belong at the application level.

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
