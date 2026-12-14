# ADR 001 — Independent scheduler for appointment completion

**Status:** Accepted for the application boundaries and workspace structure.
The execution schedule remains proposed.

## Context

[BR-06](../business-rules.md#br-06--appointment-lifecycle) requires automatic
completion after a visit ends. Administrators can later correct the attendance
record. The calendar, patient history, and administrative filters all use the
appointment status.

## Decision

Organize the monorepo as a pnpm workspace. Each application declares its own
dependencies, TypeScript configuration, build, and start command.

| Workspace | Responsibility |
| --- | --- |
| `apps/frontend` | React interface that communicates with the REST API. |
| `apps/backend` | Express API for patient and administrator requests. |
| `apps/scheduler` | Standalone Node.js application that runs scheduled jobs. |
| `packages/domain` | Shared business rules, including appointment status transitions. |
| `packages/database` | MongoDB connection logic, Mongoose models, and shared database operations. |
| `packages/config` | Configuration definitions shared by the server applications. |

The API and scheduler import shared packages rather than importing each
other's source files. The scheduler decides when to run, the domain rules
determine which visits qualify, and the database operation applies the change.

The scheduler runs as a separate process during local development and will
have its own Docker Compose service and container. It opens its own MongoDB
connection, so it can complete visits while the API is offline. Starting an
API instance never starts a scheduler.

## Proposed MVP schedule

Start with one scheduler instance. Run the completion check at scheduler
startup and every minute thereafter.

On each run, update appointments that are still `CONFIRMED` and whose scheduled
end is at or before the current time. Check both conditions in the database
update itself so that a cancellation, reschedule, or no-show correction made
since the run began is respected.

Check all overdue appointments, not just those that ended in the last minute.
The first successful run after downtime then catches up automatically. Running
the same check twice leaves already completed visits untouched.

## Trade-offs

- A stored status makes filtering by status straightforward. Under normal
  operation, a visit can remain `CONFIRMED` until the next check. For example,
  a visit ending at 10:30 may be updated at 10:30:40.
- Computing completion when reading appointments would avoid this delay, but
  every status filter would need to account for elapsed time.
- The API and scheduler can restart independently. Adding API replicas does
  not duplicate scheduled jobs.
- Separate builds require more workspace configuration than two entry points
  in one application. Changes to shared models must remain compatible with
  both applications during deployment.
- The scheduler needs its own startup, logs, and failure monitoring. An API
  health check alone cannot tell us whether visits are being completed.
