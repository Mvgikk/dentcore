# 002 · MongoDB, Mailpit and test isolation

[Review order](README.md) · [Previous: workspace](001-workspace-and-applications.md) · **Task 1.2** · `eaa555b` → `a5505c7` · 9 created, 14 modified

The API and scheduler now need a database that supports transactions. The
development database should survive restarts, while tests should start empty.
Follow those two paths separately. Use `git show a5505c7:<path>` for this
version of a file or `git diff eaa555b a5505c7 -- <path>` to see the change.

## 1. Define the services and the addresses the host can use

| File | Change | What it contributes |
| --- | --- | --- |
| [`compose.yaml`](../../compose.yaml) | Created | Runs MongoDB 8 and Mailpit on loopback ports. MongoDB uses a named volume and a health check that initializes replica set `rs0` when needed, then waits for a writable primary. Mailpit checks its own readiness. |
| [`.env.example`](../../.env.example) | Created | Supplies host-side defaults: API port 3000, MongoDB on 27017, SMTP on 1025 and Mailpit HTTP on 8025. Copying it to the ignored `.env` separates machine settings from source. |
| [`package.json`](../../package.json) | Modified | Adds `infra:up` with a readiness wait, `infra:down` and `infra:check`. Separates fast Vitest runs from `*.integration.test.ts`, which need Docker. |

**Why `directConnection=true`?** Inside Compose the member advertises
`mongodb:27017`. Node runs on the host and reaches the published address
`127.0.0.1:27017`. Direct connection keeps the driver on that address.
`replicaSet=rs0` identifies the expected set. One member enables transactions
for development, but cannot provide failover.

## 2. Turn shared package names into runtime dependencies

| File | Change | What it contributes |
| --- | --- | --- |
| [`packages/config/package.json`](../../packages/config/package.json) | Modified | Adds Zod and exports the runtime module alongside the existing Node compiler settings. The `development` condition selects TypeScript source; the default selects compiled JavaScript. |
| [`packages/config/tsconfig.json`](../../packages/config/tsconfig.json) | Created | Combines the strict root and Node settings from 1.1 and emits `src` to `dist`, supplying that default export path. |
| [`packages/config/src/index.ts`](../../packages/config/src/index.ts) | Created | `port` coerces and bounds a port number. `databaseEnv` checks the MongoDB URI format. Each process can extend the schemas with settings only it uses. |
| [`packages/database/package.json`](../../packages/database/package.json) | Modified | Adds Mongoose at runtime and Testcontainers for tests. Uses the same conditional export convention, so consumers import `@dentcore/database` in both modes. |
| [`packages/database/tsconfig.json`](../../packages/database/tsconfig.json) | Created | Applies the shared Node settings to both source and tests, mirroring the backend's strict type-checking boundary. |
| [`packages/database/tsconfig.build.json`](../../packages/database/tsconfig.build.json) | Created | Limits emitted JavaScript to `src`, keeping test code out of the runtime package. |
| [`packages/database/src/index.ts`](../../packages/database/src/index.ts) | Created | `connectDatabase(uri)` opens a dedicated Mongoose connection, awaits it, runs MongoDB `hello` and requires both `setName` and `isWritablePrimary`. It destroys the connection on failure. |

**Review checkpoint:** a URI can pass Zod validation and still point to a
standalone MongoDB server. Compare `databaseEnv.parse(...)` with the `hello`
check in `connectDatabase()`. The former checks input shape; the latter checks
what the connected server can actually do.

## 3. Let each process own its connection

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/backend/package.json`](../../apps/backend/package.json) | Modified | Makes config and database runtime dependencies. Development loads the root `.env` and selects source exports. The new `infra:check` script uses the same environment. |
| [`apps/backend/tsconfig.json`](../../apps/backend/tsconfig.json) | Modified | Adds `scripts` to type checking. The existing build configuration still emits only application source. |
| [`apps/backend/src/server.ts`](../../apps/backend/src/server.ts) | Modified | Extends `databaseEnv` with `PORT`, awaits `connectDatabase()` before listening, and releases the connection on listener failure or after `shutdown()` closes HTTP. |
| [`apps/scheduler/package.json`](../../apps/scheduler/package.json) | Modified | Loads the same `.env` and workspace exports through a separate Node command. Starting a scheduler never requires importing the API. |
| [`apps/scheduler/src/index.ts`](../../apps/scheduler/src/index.ts) | Modified | Parses the shared settings, connects independently and destroys its own connection on `SIGINT` or `SIGTERM`. It still has no recurring work. |

## 4. Prove the development and test paths separately

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/backend/scripts/check-infrastructure.ts`](../../apps/backend/scripts/check-infrastructure.ts) | Created | Checks the configured database, then sends a fictional message via `curl` over SMTP. It validates Mailpit's HTTP response with Zod and looks for this run's unique subject, so an old message cannot satisfy the check. |
| [`packages/database/tests/rollback.integration.test.ts`](../../packages/database/tests/rollback.integration.test.ts) | Created | Starts a disposable `MongoDBContainer`, uses its URI with `connectDatabase()`, forces a transaction to fail and checks the collection afterward. Nested `finally` blocks release the connection and container. |
| [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) | Modified | Records build-script decisions for new transitive packages (`cpu-features`, `ssh2`, `protobufjs`). The local Docker setup works without compiling optional SSH bindings. |
| [`pnpm-lock.yaml`](../../pnpm-lock.yaml) | Modified | Captures workspace links, Zod, Mongoose and the Testcontainers dependency tree so the same install policy works in CI. |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | Modified | Runs the isolated integration suite first. Then creates `.env` from the example, starts Compose, runs the live infrastructure check and schedules teardown with `always()`. |

## 5. Document the changed startup contract

| File | Change | What it contributes |
| --- | --- | --- |
| [`README.md`](../../README.md) | Modified | Replaces the original standalone startup sequence with environment setup, service readiness, checks and shutdown. Explains that MongoDB persists while the inbox is temporary. |
| [`docs/development.md`](../development.md) | Modified | Explains internal versus published hostnames, the SMTP/HTTP distinction and the separate test database. Use this when the same setup behaves differently inside and outside Compose. |
| [`docs/progress.md`](../progress.md) | Modified | Records the real Docker verification and moves the next task to authentication. |

## Execution flow A: from an empty volume to a listening API

1. `pnpm run infra:up` invokes `docker compose up -d --wait --wait-timeout 120`. In `compose.yaml`, `mongosh` checks `db.hello().setName`. An uninitialized set gets `rs.initiate(...)`; subsequent checks wait for `isWritablePrimary`.
2. `pnpm run dev:backend` starts `apps/backend/src/server.ts`. `databaseEnv` checks the loaded settings and `connectDatabase()` verifies the primary through the host's published port.
3. Only then does `createApp().listen(...)` accept requests. The health handler itself still responds without a database query. The startup check and the HTTP endpoint answer different questions.
4. `pnpm run infra:check` runs a separate process. It opens and closes its own database connection, sends SMTP to port 1025 and fetches `/api/v1/messages` on port 8025. Finding the generated subject proves delivery to the intended inbox.

## Execution flow B: why the rollback test is meaningful

1. In `rollback.integration.test.ts`, `MongoDBContainer.start()` supplies a fresh replica set on a dynamically assigned port. The test builds its URI from `getConnectionString()` instead of reading the development URI.
2. Inside `connection.transaction(...)`, both `insertOne` and `countDocuments` receive the same `session`. Seeing **one** document proves the write took place.
3. The callback throws a specific error. Vitest checks that the transaction rejected with **that error**, so connection errors or failed assertions cannot masquerade as a successful rollback.
4. A count outside the transaction returns **zero**. This second observation proves the write was rolled back.

## Verification recorded for 1.2

| Command | Local result |
| --- | --- |
| `pnpm install --frozen-lockfile` and `pnpm run check` | Installation, formatting, lint, type checks, 2 fast tests and builds passed. |
| `pnpm run infra:up` and `docker compose ps` | Both containers started and reported healthy. |
| `docker compose exec -T mongodb mongosh --quiet --eval 'printjson(rs.status().members.map(m => ({ name: m.name, state: m.stateStr })))'` | `mongodb:27017` reported `PRIMARY`. |
| `pnpm run test:integration` | Initially blocked by the missing Docker runtime. After Docker Desktop was installed, the rollback test passed (1/1). Only the development MongoDB remained afterward. |
| `pnpm run infra:check` | Confirmed a writable primary and found the unique test email in Mailpit. |

**Next:** [003 · Authentication and roles](003-authentication-and-roles.md)
