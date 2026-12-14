# ADR 002 — Authentication and session management

**Status:** Accepted for AUTH-01 through AUTH-11.

## Context

The clinic needs role-based access, patient ownership checks, and a way for
users to review and revoke individual logins. A patient should be able to
sign out a lost phone while staying signed in on a laptop.

## Decisions

| ID | Decision |
| --- | --- |
| AUTH-01 | Verify short-lived JWT access tokens without a session lookup on ordinary requests. Manage refresh sessions in MongoDB. |
| AUTH-02 | Patients may sign in before verifying their email. Require verification before booking. |
| AUTH-03 | Create administrators through a dedicated initialization script. Public registration creates patients only. |
| AUTH-04 | Support password recovery through an email reset link. |
| AUTH-05 | Offer “Remember me” to extend the refresh session while keeping access tokens short-lived. |
| AUTH-06 | Provide a dedicated screen where users can view their own active sessions and revoke individual sessions. |
| AUTH-07 | Use 15-minute JWT access tokens and separate [lifetimes](#lifetimes) for sessions and email links. |
| AUTH-08 | Keep access tokens in memory, rotate refresh tokens in protected cookies, and use single-use email links. |
| AUTH-09 | Check the current server-side session before authorizing sensitive actions. |
| AUTH-10 | During password recovery, ask the user whether to revoke all existing sessions on successful reset. |
| AUTH-11 | Let users revoke all other sessions in one action while keeping their current session. |

## Lifetimes

| Credential or session | Lifetime |
| --- | --- |
| JWT access token | 15 minutes |
| Standard refresh session | 24 hours |
| “Remember me” refresh session | 30 days |
| Email verification link | 24 hours |
| Password reset link | 15 minutes |
| Account reactivation link | 30 minutes |

“Remember me” changes the refresh session lifetime. Each access token still
expires 15 minutes after issuance.

## How a session works

1. **Sign in.** Verify credentials and account status. Each successful login
   creates a separate [refresh session](../database-design.md#refresh-sessions)
   and issues an access token linked to that session.
2. **Use the API.** Validate the JWT signature, issuer, audience, and expiry.
   Enforce role and resource ownership rules on the backend. Booking still
   requires a current, active patient account with a verified email.
3. **Refresh.** Check the refresh credential, session expiry, revocation status,
   and current account state before issuing a new JWT with current permissions.
4. **Revoke.** Signing out revokes the current refresh session. The session
   screen can revoke another session belonging to the same user. Account
   deactivation or deletion ends all refresh sessions for that account.

## Sensitive actions

In addition to JWT verification, check that the token's session belongs to
the authenticated user, is unexpired, and has not been revoked. Apply this
check to:

- Changing a password or email address while signed in.
- Viewing and managing active sessions.
- Deactivating or deleting an account.
- Creating, cancelling, or rescheduling appointments.
- Administrative writes.

Password recovery uses the reset link so it also works when signed out.

## Two different sign-out choices

| Where | User choice | Result |
| --- | --- | --- |
| Password reset | “Sign out of all devices?” — Yes | On successful reset, revoke every existing session, including any on this device. |
| Password reset | “Sign out of all devices?” — No | Change the password and leave existing sessions as they are. |
| Active sessions | “Sign out of all other devices” | Revoke the user's other sessions and preserve the session making the request. |

## Why this approach

An API instance can authenticate ordinary requests without loading a session
from MongoDB. Keeping refresh sessions on the server gives users control over
which logins can continue renewing access.

Revocation immediately blocks refreshes and sensitive actions. Ordinary
requests can still succeed for the remaining lifetime of an issued JWT,
up to 15 minutes. The session screen should explain this distinction.

## Token storage and protection

- Keep the access token in frontend memory. Deliver a random refresh token in
  a Secure, HttpOnly cookie and protect cookie-based actions against CSRF.
- Rotate the refresh token on every successful refresh. In MongoDB, replace
  the previous token hash with the new one. The old token cannot be used again.
- Use separate, expiring, single-use links for registration verification,
  password recovery, and account reactivation. Store only the token hashes
  in MongoDB. A password reset must not bypass the
  [reactivation process](../business-rules.md#br-13--patient-account-closure).
