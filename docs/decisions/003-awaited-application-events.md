# ADR 003 — Awaited application events

**Status:** Accepted.

## Context

Registration and resend must wait for SMTP acceptance to preserve the
[API's `503 MAIL_UNAVAILABLE` response](../api.md#authentication-endpoints).
Auth owns the verification credential. Notifications owns the language,
message content, link format and delivery mechanism.

Injecting an email sender directly is simpler for one notification, but
requires every publisher to know the channel and its failure policy. Native
Node.js `EventEmitter.emit()` returns a boolean and does not wait for promises
returned by listeners. A controller could report success before SMTP fails.

## Decision

Use an in-process [AsyncEventBus](../../apps/backend/src/common/events/async-event-bus.ts)
with one required asynchronous listener per event. The publishing feature
defines the payload and its event map. [ApplicationEvents](../../apps/backend/src/events/application.events.ts)
combines the feature maps. These contracts are internal to the backend.

[createApp()](../../apps/backend/src/app.ts) creates a fresh dispatcher and
supplies the complete listener map once. Publishers receive only `emit()`
typed for their feature. No request adds listeners. A synchronous throw or
an asynchronous rejection rejects `emit()` and reaches the awaiting caller.

For `EmailVerificationRequested`, the listener translates `EmailDeliveryError`
into `503 MAIL_UNAVAILABLE`. Other errors follow the global error handler.
The event contains the raw token. Never log the payload, message, verification
URL or transport diagnostics. Persist only the digest and expiry, as in
[ADR 002](002-authentication-and-session-management.md).

## Consequences

- The response waits for SMTP acceptance, which does not guarantee inbox
  delivery. The dispatcher has no queue, retries or durable history.
- The database write precedes dispatch. If delivery fails or the process
  stops between the write and dispatch, the account remains unverified.
  A resend replaces the previous digest even when delivery fails. The
  patient can sign in and request a fresh link.
- Add a listener at application startup for each new event. Before supporting
  multiple listeners, decide which failures should affect the HTTP response.
  Cross-process or durable delivery would need a separate design.
