# DentCore implementation walkthroughs

Start with the decisions below, then read the guides in order. Each guide
introduces the files a feature depends on before tracing what happens at runtime.
Paths are relative to the repository root. Links open the **current** file;
the change labels describe what happened **at that milestone**.

| Read | Question to answer | Source snapshot | Created / modified |
| --- | --- | --- | --- |
| [Foundations](#foundations) | Which requirements shaped the architecture? | `5187c44` and `dc9fec1` | 13 / 0 |
| [001 · Workspace and applications](001-workspace-and-applications.md) | How do three applications build and start independently? | 1.1 · `eaa555b` | 31 / 2 |
| [002 · MongoDB, Mailpit and test isolation](002-local-infrastructure.md) | How does each process get a usable database, and how do tests avoid development data? | 1.2 · `a5505c7` | 9 / 14 |
| [003 · Authentication and roles](003-authentication-and-roles.md) | What connects a React form, a shared DTO, a signed token and a MongoDB session? | 1.3 · `c1fdadf` plus [DTO follow-up](003-authentication-and-roles.md#shared-dto-follow-up) | 22 / 20 before the follow-up and guides |
| [004 · Clinic catalogue](004-clinic-catalogue.md) | How can one list of assignments support two ways to choose a dentist and treatment? | 1.4 · based on `40999c1` | 17 / 23 including guides |

No files were deleted in the original snapshots. The same file can appear in several
guides. For example, `apps/backend/src/server.ts` first opens an HTTP port,
then waits for MongoDB, then supplies authentication dependencies.

## Foundations

### 1. Establish the project boundary

| File | Change | What to look for |
| --- | --- | --- |
| [`.gitignore`](../../.gitignore) | Created · `5187c44` | Keeps installed packages, generated output, logs, coverage and local environment values out of Git. The `.env.example` exception makes shareable setup instructions possible in 1.2. |
| [`docs/scope.md`](../scope.md) | Created · `dc9fec1` | Start with the assignment coverage table. It explains why patient and administrator roles come before the catalogue, and why dentists have profiles rather than logins. |
| [`docs/business-rules.md`](../business-rules.md) | Created | Converts the scope into rules the server can enforce. Compare BR-01, which allows sign-in before verification, with BR-05, which requires verification to book. |
| [`docs/user-experience.md`](../user-experience.md) | Created | Turns those rules into patient and administrator journeys. The booking steps explain why a future calendar selection must survive authentication. UX-06 and UX-07 guide the current forms. |

The remaining foundation files were all introduced in `dc9fec1`. Read the
architecture decision records (ADRs) as explanations of trade-offs. Some
describe behavior scheduled for later milestones.

### 2. Follow the decisions from processes to screens

| File | Change | What to look for |
| --- | --- | --- |
| [`docs/decisions/001-automatic-completion.md`](../decisions/001-automatic-completion.md) | Created | Explains why the scheduler is a separate process. The API can scale or restart without starting another copy of a scheduled job. The execution schedule is still a proposal. |
| [`docs/decisions/002-authentication-and-session-management.md`](../decisions/002-authentication-and-session-management.md) | Created | Defines what a signed access token proves and when the API must also check a live session. Keep the lifetime table open during guide 003. |
| [`docs/database-design.md`](../database-design.md) | Created | Maps identities, sessions and appointments to MongoDB documents. Read the user/session relationship first, then DB-06 for the transaction requirement behind guide 002. |
| [`docs/backend-architecture.md`](../backend-architecture.md) | Created | Assigns HTTP handling to Express, use cases to feature services and persistence to the database package. Manual dependency injection lets tests supply a different mail sender. |
| [`docs/api.md`](../api.md) | Created | Sets the contract between backend and frontend: `/api/v1`, a `data` envelope on success and Problem Details on errors. The concrete authentication table arrived in 1.3. |
| [`docs/frontend-architecture.md`](../frontend-architecture.md) | Created | Divides client responsibilities among navigation, forms, HTTP, cached server data and translation. Its session refresh section explains why concurrent requests share a refresh. |

### 3. Turn the design into reviewable steps

| File | Change | What to look for |
| --- | --- | --- |
| [`docs/development.md`](../development.md) | Created | Explains the hybrid setup: run apps on the host, supporting services in Compose and database integration tests in disposable containers. |
| [`docs/development-roadmap.md`](../development-roadmap.md) | Created | Defines dependencies and observable acceptance criteria. The first four guides cover milestone 1. |
| [`docs/progress.md`](../progress.md) | Created | Records which criteria have passed and identifies the next task. |

**Implementation boundary:** the database defines `User`, `Session`, `Dentist`,
`Treatment` and `Specialization`.
The domain package has a manifest, the scheduler connects without registering a
job, and the administrator panel checks access. The appointment model, calendar,
automatic completion and full session-management screens are later work.

## Inspect the history without changing branches

These are the results of the repository review **before adding these guides**.
The branch was `feature/authentication`, with `HEAD` at `a5505c7`.

| Command | Observed result |
| --- | --- |
| `git log --oneline --decorate --graph --all -35` | Four commits in one line of history: initial ignore rules, planning, workspace, infrastructure. |
| `git log --first-parent --name-status --format='%h %s' -12` | Identified each committed file's creation or modification. The first three rows of the reading order come from these changes. |
| `git diff --cached --name-status` | No staged changes. |
| `git diff HEAD --stat` | 20 tracked files modified for 1.3. |
| `git status --short --branch --untracked-files=all` | Also found 22 new authentication files. Together with the 53 tracked files, this gives 75 distinct project files. |
| `git check-ignore -v docs/requirements.md AGENTS.md` | Both local reference files are excluded through `.git/info/exclude`; neither belongs to a commit. |

For a file that has evolved, compare the snapshots directly:

```sh
git show eaa555b:apps/backend/src/server.ts
git show a5505c7:apps/backend/src/server.ts
git diff a5505c7 -- apps/backend/src/server.ts
```

For the original authentication service, use
`git show c1fdadf:apps/backend/src/modules/auth/service.ts`. Verification tables
in the guides report local results recorded during implementation. They are
separate from the workflow steps configured for GitHub Actions.

**Continue:** [001 · Workspace and applications](001-workspace-and-applications.md)
