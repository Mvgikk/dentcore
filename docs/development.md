# DentCore — Development and testing

See the [setup instructions](../README.md#run-locally) for the runnable
workspace and [progress tracker](progress.md) for the current implementation.

| ID | Decision | Status |
| --- | --- | --- |
| DEV-01 | Run the three applications locally and supporting infrastructure in Docker Compose. | Accepted |
| DEV-02 | Use Mailpit to capture outgoing email in a local inbox. | Accepted |
| DEV-03 | Run checks on demand locally and automatically in continuous integration (CI). | Accepted |
| DEV-04 | Use Vitest, Supertest, React Testing Library, Playwright, and Testcontainers. | Accepted |
| DEV-05 | Run CI with GitHub Actions. | Accepted |
| DEV-06 | Use short-lived feature branches and Conventional Commits. | Accepted |

## Local development

Run the Vite frontend, Express API, and scheduler as separate processes on the
developer's machine. This keeps hot reload and debugger access straightforward.
Docker Compose runs the [single-node MongoDB replica set](database-design.md#db-06--transactions-and-time-off)
used for development. Integration tests use a separate, disposable database.

`pnpm run infra:up` starts both services with ports bound to `127.0.0.1`.
On first startup, the MongoDB health check initializes `rs0`. The replica
set advertises `mongodb:27017` inside Compose. The API and scheduler run on
the host, so the example `MONGODB_URI` uses `directConnection=true` to keep
the driver on the published port instead of following that internal hostname.
Each process checks for a writable primary before starting.

### Local email with Mailpit

Run [Mailpit](https://mailpit.axllent.org/) alongside MongoDB in Docker
Compose. The local API sends email to Mailpit's SMTP listener. Use its web
inbox to open verification, password reset, and account reactivation links
and to inspect booking confirmations in Polish and English.

`pnpm run infra:check` sends a message to `patient@example.test` and looks
for its unique subject through the Mailpit API. The root `.env` sets the
published SMTP and inbox ports via `SMTP_PORT` and `MAILPIT_WEB_PORT`.

The API reads [SMTP settings](../apps/backend/src/config/smtp.config.ts) at
startup. The defaults match local Mailpit: `SMTP_HOST=127.0.0.1`,
`SMTP_PORT=1025`, `SMTP_SECURE=false` and
`SMTP_FROM="DentCore <dentcore@example.test>"`. `SMTP_SECURE=true` starts
TLS immediately on connection. The infrastructure check targets local
Mailpit independently of the API's sender configuration.

For the [booking milestone](development-roadmap.md#2-appointment-booking),
check that the confirmation matches the saved visit and that a rejected
booking sends no email. Use fictional recipients. A production email provider
is a separate deployment decision.

## From a feature branch to CI

1. Create a short-lived branch from `master`, for example `feature/appointment-booking`.
2. During development, run the checks relevant to the change. Before opening
   a pull request, run the full project checks through pnpm.
3. Use a descriptive Conventional Commit such as
   `feat(appointments): prevent overlapping bookings`.
4. On pushes and pull requests, GitHub Actions checks out the committed code
   in a clean environment, installs dependencies from the pnpm lockfile, and
   runs the project's checks. Review failures in the job logs before merging.

Local checks use the same scripts as CI. Developers choose when to invoke
them; no pre-commit hook is required. EditorConfig keeps editor settings
consistent. Prettier checks formatting, ESLint flags code issues, and strict
TypeScript checks types. Tests verify behavior, and the build checks that
the applications and shared packages compile together.

CI reports failures on GitHub. Blocking merges on a failed check requires a
separate repository rule that makes that check mandatory.

## Testing strategy

`pnpm run test` excludes `*.integration.test.ts`. Run those files with
`pnpm run test:integration`. Testcontainers starts MongoDB on a dynamically
assigned port, and the test uses the container's URI independently of
`MONGODB_URI`. The container is removed even if a test assertion fails.

`pnpm run test:browser` uses Playwright against the latest frontend build.
Playwright launches a preview server and the real Express API with a
disposable Testcontainers database. The test receives a verification email
at a unique fictional address in the running Mailpit inbox. It uses the
Mailpit API to follow the same link as a patient. See the [browser test
setup](../README.md#verify-changes).

| Tool | Example in DentCore |
| --- | --- |
| Vitest | Check the 24-hour cancellation boundary with a controlled clock. |
| Supertest | Send requests to the Express API and verify status codes and response bodies. |
| React Testing Library | Verify that a patient can choose another time after a booking conflict. |
| Playwright | Complete the booking flow in a browser and verify the visit appears in the patient's history or upcoming visits. |
| Testcontainers | Start a temporary MongoDB instance for integration tests involving indexes and transactions. |

### Example: two patients request overlapping visits

The [overlap constraints](database-design.md#db-05--preventing-overlapping-appointments)
depend on real MongoDB behavior. A mock could return the expected conflict
even if the application never created the unique indexes.

1. The test suite uses [Testcontainers for Node.js](https://node.testcontainers.org/modules/mongodb/)
   to start a temporary MongoDB container. Configure a single-node replica
   set for transactions, wait for a writable primary, and create the application
   indexes before sending requests.
2. Create two fictional, verified patients and one available dentist. Use
   Supertest to submit overlapping bookings concurrently.
3. Assert that one request returns `201`, the other returns
   [409 with `APPOINTMENT_CONFLICT`](api.md#api-03--errors), and exactly one
   confirmed visit exists. Either patient may win.
4. Isolate test data between cases and dispose of the container after the suite.

This suite requires a Docker-compatible runtime locally and in CI. Starting
MongoDB costs time, so keep calculations such as cancellation deadlines in
fast unit tests that can run without Docker.
