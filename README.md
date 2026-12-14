# DentCore

DentCore is a dental appointment booking portal for a single clinic.
See the [progress tracker](docs/progress.md)
for the current milestone and the [roadmap](docs/development-roadmap.md) for
acceptance criteria.

## Run locally

Use Node.js 24 and pnpm 12.11.2. Run these commands from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

The initial workspace runs without a database or mail server. Use `Ctrl+C`
to stop the development processes. To run just one application:

| Command | What to expect |
| --- | --- |
| `pnpm run dev:frontend` | React start page at [localhost:5173](http://localhost:5173). Vite proxies `/api` to the local backend on port 3000. |
| `pnpm run dev:backend` | Express API with a [health endpoint](http://localhost:3000/api/v1/health). |
| `pnpm run dev:scheduler` | Starts independently and waits for source changes in watch mode. No recurring jobs are registered yet. |

## Verify changes

`pnpm run check` runs the same checks as GitHub Actions. Run the individual
steps during development for faster feedback.

| Command | Purpose |
| --- | --- |
| `pnpm run format:check` | Check formatting. Use `pnpm run format` to apply fixes. |
| `pnpm run lint` | Run ESLint. |
| `pnpm run typecheck` | Check TypeScript without emitting files. |
| `pnpm run test` | Run Vitest, including the Express API smoke tests. |
| `pnpm run build` | Build each application into its own `dist/` directory. |

## Workspace

- `apps/frontend` — [React and Vite frontend](docs/frontend-architecture.md).
- `apps/backend` — [Express API](docs/backend-architecture.md).
- `apps/scheduler` — [independent background application](docs/decisions/001-automatic-completion.md).
- `packages/config` — shared Node.js TypeScript settings.
- `packages/domain` and `packages/database` — reserved workspaces for business
  rules and MongoDB operations as features are introduced.

The Node.js applications run TypeScript directly in development. Their builds
rewrite relative `.ts` imports to `.js` so Node can run the compiled output.
The frontend uses Vite for development and production builds.

See the [MVP scope](docs/scope.md), [business rules](docs/business-rules.md),
and [development workflow](docs/development.md) for the agreed design.
