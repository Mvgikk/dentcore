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
| `pnpm run dev:frontend` | React start page at [localhost:5173](http://localhost:5173). Vite proxies `/api` to the local backend on port 3000. |
| `pnpm run dev:backend` | Express API with a [health endpoint](http://localhost:3000/api/v1/health). |
| `pnpm run dev:scheduler` | Starts independently and waits for source changes in watch mode. No recurring jobs are registered yet. |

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
| `pnpm run test:integration` | Verify transaction rollback on a disposable MongoDB replica set. Requires Docker; Compose can be stopped. |
| `pnpm run infra:check` | Verify the running development replica set and delivery to Mailpit. |
| `pnpm run build` | Build applications and shared packages into their own `dist/` directories. |

## Workspace

- `apps/frontend` — [React and Vite frontend](docs/frontend-architecture.md).
- `apps/backend` — [Express API](docs/backend-architecture.md).
- `apps/scheduler` — [independent background application](docs/decisions/001-automatic-completion.md).
- `packages/config` — shared environment validation and Node.js TypeScript settings.
- `packages/database` — Mongoose connections and shared MongoDB operations.
- `packages/domain` — reserved for shared business rules.

The Node.js applications run TypeScript directly in development. Their builds
rewrite relative `.ts` imports to `.js` so Node can run the compiled output.
The frontend uses Vite for development and production builds.

See the [MVP scope](docs/scope.md), [business rules](docs/business-rules.md),
and [development workflow](docs/development.md) for the agreed design.
