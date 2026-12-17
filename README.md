# DentCore

DentCore is a dental appointment booking portal for a single clinic.
See the [progress tracker](docs/progress.md)
for the current milestone and the [roadmap](docs/development-roadmap.md) for
acceptance criteria.

## Run locally

Use Node.js 24, pnpm 12.11.2, and a running Docker engine with Docker Compose
(Linux containers). The email check also needs `curl` with SMTP support.
From the repository root, copy `.env.example` to `.env` on first setup, then run:

```sh
pnpm install --frozen-lockfile
pnpm run infra:up
pnpm run infra:check
pnpm run catalogue:seed
pnpm run dev
```

Compose waits for MongoDB to elect a primary and for Mailpit to be ready.
`infra:check` checks the database connection and sends a sample message to
the [Mailpit inbox](http://127.0.0.1:8025) over SMTP on port 1025.
The API and scheduler each connect to MongoDB on port 27017.

Use `Ctrl+C` to stop the apps, then `pnpm run infra:down` to remove the
containers. MongoDB data persists in a named volume. The Mailpit inbox is
temporary. To run just one application:

| Command | What to expect |
| --- | --- |
| `pnpm run dev:frontend` | Patient and administrator sign-in at [localhost:5173](http://localhost:5173). Vite proxies `/api` to the local backend on port 3000. |
| `pnpm run dev:backend` | Express API with a [health endpoint](http://localhost:3000/api/v1/health). |
| `pnpm run dev:scheduler` | Starts independently and waits for source changes in watch mode. No recurring jobs are registered yet. |

## Browse the fictional clinic

`pnpm run catalogue:seed` adds three dentists, four specializations and six
treatments to the configured MongoDB database. Running it again inserts only
missing sample records. It preserves edits and deactivations.

- Open [Zabiegi / Treatments](http://localhost:5173/treatments), switch to
  **EN** and choose **Fluoride treatment**. Its description stays in Polish
  because the English translation is missing. Choose Julia Wolska or Lena Bielska.
- Open [Dentyści / Dentists](http://localhost:5173/dentists), choose Marek
  Kalinowski and select **Usunięcie zęba / Tooth extraction**.

Both paths work as a guest. Reload the page or switch languages to check the
selection. Choosing a pair does not reserve a time.

## Try the sign-in flow

1. Open [localhost:5173](http://localhost:5173). Use **EN** to switch from
   Polish to English. Use `localhost` consistently: the API checks the exact
   browser origin against `FRONTEND_ORIGIN`.
2. Choose **Załóż konto** / **Create account**. Use fictional details, an
   address such as `anna@example.test`, and a password of 12–128 characters.
3. Open the message in [Mailpit](http://127.0.0.1:8025), follow the link,
   and confirm the email address. You can also sign in first and request a
   replacement link. Each link works once and expires after 24 hours.
4. Sign in, reload the page to restore the session, then sign out. A standard
   session lasts 24 hours. **Remember me** extends it to 30 days.

The API generates a random JWT signing key on local startup. After a restart,
the browser can use its refresh cookie to obtain a new access token.
For a persistent key, set `JWT_SECRET` to a randomly generated secret of
at least 32 characters in the ignored `.env`. It is required in production.
See the [authentication API](docs/api.md#authentication-endpoints) for details.

### Create an administrator

With MongoDB running, supply `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`,
`ADMIN_EMAIL`, and `ADMIN_PASSWORD` to `pnpm run admin:init`. Optionally set
`ADMIN_LANGUAGE` to `pl` (default) or `en`. For example, in PowerShell:

```powershell
$env:ADMIN_FIRST_NAME = 'Jan'
$env:ADMIN_LAST_NAME = 'Nowak'
$env:ADMIN_EMAIL = 'admin@example.test'
$env:ADMIN_PASSWORD = (Get-Credential -UserName $env:ADMIN_EMAIL -Message 'New DentCore administrator').GetNetworkCredential().Password
try { pnpm run admin:init } finally { Remove-Item Env:ADMIN_PASSWORD }
```

Use the same password rules as registration. The script creates a verified
administrator and rejects an existing email address. Sign in through the same
form as a patient to see the administrator panel.

## Verify changes

`pnpm run check` runs formatting, linting, type checks, fast tests, and builds
without Docker. GitHub Actions also runs the integration tests and checks
the Compose services. Run individual steps for faster feedback:

| Command | Purpose |
| --- | --- |
| `pnpm run format:check` | Check formatting. Use `pnpm run format` to apply fixes. |
| `pnpm run lint` | Run ESLint. |
| `pnpm run typecheck` | Check TypeScript without emitting files. |
| `pnpm run test` | Run tests that need no infrastructure, including the Express API smoke tests. |
| `pnpm run test:integration` | Verify catalogue seeding and filtering, schedules, authentication, sessions, permissions, and rollback on disposable MongoDB replica sets. Requires Docker; Compose can be stopped. |
| `pnpm run test:browser` | Exercise both catalogue paths, language fallback, registration, Mailpit verification, sign-in, session restoration, and logout with Playwright. Requires a frontend build, Docker, and Mailpit. |
| `pnpm run infra:check` | Verify the running development replica set and delivery to Mailpit. |
| `pnpm run build` | Build applications and shared packages into their own `dist/` directories. |

For browser tests, install Chromium once with
`pnpm --filter @dentcore/frontend exec playwright install chromium`.
Run `pnpm run infra:up`, `pnpm run build`, then `pnpm run test:browser`.
Playwright starts its own frontend preview on port 5174 and API on port 3001.
The [development workflow](docs/development.md#testing-strategy) describes test isolation.

## Workspace

- `apps/frontend` — [React and Vite frontend](docs/frontend-architecture.md).
- `apps/backend` — [Express API](docs/backend-architecture.md).
- `apps/scheduler` — [independent background application](docs/decisions/001-automatic-completion.md).
- `packages/config` — shared environment validation and Node.js TypeScript settings.
- `packages/contracts` — [shared API contracts](docs/backend-architecture.md#shared-http-contracts): Zod request schemas and TypeScript response DTOs for the backend and frontend.
- `packages/database` — Mongoose connections and shared MongoDB operations.
- `packages/domain` — reserved for shared business rules.

The Node.js applications run TypeScript directly in development. Their builds
rewrite relative `.ts` imports to `.js` so Node can run the compiled output.
The frontend uses Vite for development and production builds.

See the [MVP scope](docs/scope.md), [business rules](docs/business-rules.md),
and [development workflow](docs/development.md) for the agreed design.
