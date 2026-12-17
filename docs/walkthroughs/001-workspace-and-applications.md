# 001 · Workspace and applications

[Review order](README.md) · **Task 1.1** · `dc9fec1` → `eaa555b` · 31 created, 2 modified

The first working version had three entry points and one small HTTP contract.
Read this snapshot before adding MongoDB to the picture. To see the original
code behind any link, use `git show eaa555b:<path>`.

## 1. Establish the workspace

| File | Change | What it contributes |
| --- | --- | --- |
| [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) | Created | Discovers `apps/*` and `packages/*` as one workspace. The initial build policy lets Sass use the prebuilt watcher without a local native build. |
| [`package.json`](../../package.json) | Created | Pins pnpm 12.11.2 and Node 24.x, declares shared development tools and provides the root commands. Compare parallel `dev` for independent processes with recursive `build` for dependent packages. |
| [`packages/config/package.json`](../../packages/config/package.json) | Created | Names `@dentcore/config` so Node applications can reference one shared TypeScript configuration using a workspace dependency. |
| [`packages/domain/package.json`](../../packages/domain/package.json) | Created | Reserves a place for rules shared by the API and scheduler without importing Express or Mongoose. There was no domain implementation to build yet. |
| [`packages/database/package.json`](../../packages/database/package.json) | Created | Reserves the persistence boundary separately from the domain rules. Guide 002 supplies its first connection function. |

## 2. Define what valid code looks like

Read the compiler settings from general to specific. The browser and Node
share safety checks but resolve modules differently.

| File | Change | What it contributes |
| --- | --- | --- |
| [`tsconfig.base.json`](../../tsconfig.base.json) | Created | Establishes strict TypeScript 6, checked indexed access, exact optional fields and no output on compilation errors. Every application inherits this baseline. |
| [`packages/config/tsconfig.node.json`](../../packages/config/tsconfig.node.json) | Created | Adds `NodeNext`, Node types and erasable TypeScript syntax. Node 24 runs source files directly; `tsc` rewrites relative `.ts` imports to `.js` for compiled execution. |
| [`.editorconfig`](../../.editorconfig) | Created | Requests UTF-8, LF, two-space indentation and final newlines in editors. Keeps intentional trailing spaces in Markdown. |
| [`.gitattributes`](../../.gitattributes) | Created | Gives Git its own LF rule so Windows checkout behavior agrees with the editor and Linux CI. |
| [`.prettierrc.json`](../../.prettierrc.json) | Created | Sets single quotes and a 100-column print width for the root formatting commands. |
| [`.prettierignore`](../../.prettierignore) | Created | Excludes the generated lockfile, build output, coverage and Markdown from Prettier. Documentation links therefore need a separate check. |
| [`eslint.config.js`](../../eslint.config.js) | Created | Applies JavaScript and TypeScript rules plus React Hooks checks in frontend source. The root lint command treats warnings as failures. |

## 3. Build a testable API before opening a port

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/backend/package.json`](../../apps/backend/package.json) | Created | Adds Express 5 and Zod, Supertest for HTTP tests, and scripts to watch TypeScript, compile and start JavaScript. |
| [`apps/backend/tsconfig.json`](../../apps/backend/tsconfig.json) | Created | Applies both compiler configurations to `src` and `tests`, so test code must satisfy the same strict checks as application code. |
| [`apps/backend/tsconfig.build.json`](../../apps/backend/tsconfig.build.json) | Created | Narrows compilation to `src` and emits to `dist`. The runtime build excludes tests even though type checking includes them. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Created | `createApp()` assembles Express, disables the identifying header, serves health and returns a JSON 404. It does not choose a port, so callers control how to run it. |
| [`apps/backend/src/server.ts`](../../apps/backend/src/server.ts) | Created | Validates `PORT` with Zod, defaults to 3000 and calls `createApp().listen(...)`. This is the process entry point bypassed by tests. |
| [`apps/backend/tests/app.test.ts`](../../apps/backend/tests/app.test.ts) | Created | Vitest runs Supertest against `createApp()` directly. Checks `data.status` on success and the HTTP status, media type and `ROUTE_NOT_FOUND` code on a wrong API version. |

**Review checkpoint:** trace why `app.test.ts` still works without a database
after 1.2. The database connection belongs to `server.ts`, and the health
handler in `app.ts` has no persistence dependency.

## 4. Connect the browser to the API

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/frontend/package.json`](../../apps/frontend/package.json) | Created | Adds React, React DOM, Vite, its React plugin and Sass. Vite owns browser development, bundling and preview. |
| [`apps/frontend/tsconfig.json`](../../apps/frontend/tsconfig.json) | Created | Adds DOM types, JSX and bundler resolution to the strict baseline. `noEmit` leaves production output to Vite. |
| [`apps/frontend/vite.config.ts`](../../apps/frontend/vite.config.ts) | Created | Enables React and proxies `/api` to port 3000. Browser code can use a relative URL while the API runs in another process. |
| [`apps/frontend/index.html`](../../apps/frontend/index.html) | Created | Supplies the Polish document language, mobile viewport, React root and module entry point. |
| [`apps/frontend/src/main.tsx`](../../apps/frontend/src/main.tsx) | Created | `createRoot(...).render(...)` mounts `App` inside React `StrictMode` on that HTML root. |
| [`apps/frontend/src/App.tsx`](../../apps/frontend/src/App.tsx) | Created | Initially rendered the tooth mark, brand and Polish placeholder. The same component becomes the authentication screen selector in 1.3. |
| [`apps/frontend/src/App.module.scss`](../../apps/frontend/src/App.module.scss) | Created | Introduces the light palette and local `.page` and `.brand` classes. The module import connects the compiled class names to `App`. |

## 5. Give scheduled work a separate process

| File | Change | What it contributes |
| --- | --- | --- |
| [`apps/scheduler/package.json`](../../apps/scheduler/package.json) | Created | Defines its own watch, build and start scripts and uses the same Node configuration as the API. No Express dependency is needed. |
| [`apps/scheduler/tsconfig.json`](../../apps/scheduler/tsconfig.json) | Created | Compiles only scheduler source into its own `dist`, so it can start independently of the backend build. |
| [`apps/scheduler/src/index.ts`](../../apps/scheduler/src/index.ts) | Created | Initially printed that no jobs were registered. It demonstrates the process boundary in ADR 001; appointment completion belongs to 3.4. |

## 6. Make the setup reproducible

| File | Change | What it contributes |
| --- | --- | --- |
| [`pnpm-lock.yaml`](../../pnpm-lock.yaml) | Created | Records resolved dependency versions and local links. Read the `importers` for the workspace manifests above; the transitive package list is generated. |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | Created | On pushes and pull requests, prepares pnpm and Node 24 on Ubuntu, installs from the frozen lockfile and runs the same root `check` script as a developer. |
| [`README.md`](../../README.md) | Created | Turns the workspace scripts into setup instructions, application URLs and expected behavior. Read the historical version for the original infrastructure-free startup. |
| [`docs/development.md`](../development.md) | Modified | Links the accepted workflow to the runnable setup and progress tracker. |
| [`docs/progress.md`](../progress.md) | Modified | Marks the workspace complete and identifies local infrastructure as the next dependency. |

## Execution flow: one page load, then a health request

1. `pnpm run dev` in the root `package.json` starts each application's `dev` script. Only `apps/backend/src/server.ts` opens the API listener.
2. Visit `/` on port 5173. Vite serves `index.html`; `main.tsx` mounts `App`, which imports `App.module.scss`. The placeholder makes no API call.
3. Request `/api/v1/health` on port 5173 separately. The proxy in `vite.config.ts` forwards the path to port 3000. The `app.get` handler in `createApp()` responds with `200` and `{"data":{"status":"ok"}}`.
4. Change `v1` to `v999`. The route no longer matches, so the final middleware returns `404 application/problem+json`. `app.test.ts` exercises both paths directly in Express, bypassing Vite.

## Verification recorded for 1.1

| Command or check | Local result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Fresh installation succeeded with the committed dependency graph. |
| `pnpm run check` | Formatting, linting, strict type checks, both API tests and application builds passed. |
| `pnpm run dev` | Frontend, API and scheduler started. Direct and proxied requests to `/api/v1/health` both returned `200`. |

**Next:** [002 · MongoDB, Mailpit and test isolation](002-local-infrastructure.md)
