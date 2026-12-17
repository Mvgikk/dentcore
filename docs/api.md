# REST API conventions

**Status:** API-01 through API-06 accepted. The routes below illustrate the
conventions. The OpenAPI specification will define the endpoint contracts.

## API-01 — Resource names

Use the [backend's version prefix](backend-architecture.md#accepted-decisions)
`/api/v1`, plural nouns for collections, and lowercase kebab-case for multiword
paths. Use `treatments` for the clinic catalogue. Examples:

| Request | Purpose |
| --- | --- |
| `GET /api/v1/treatments` | Browse treatments |
| `GET /api/v1/dentists/{id}` | View one dentist |
| `GET /api/v1/time-off` | List absences for administrative use |
| `GET /api/v1/auth/sessions` | List the signed-in user's active sessions |

### Public catalogue

`GET /api/v1/catalogue` returns the clinic's combined selection data without
authentication. The only query parameter is `language` (`pl` by default, or
`en`). Unsupported languages, repeated values and unknown parameters return
`422 INVALID_INPUT`. Missing English fields fall back to Polish independently.

On `200`, `data` contains two arrays:

| Field | Public fields on each item |
| --- | --- |
| `dentists` | `id`, `firstName`, `lastName`, `biography`, `qualifications`, `specializations` (names), `treatmentIds` |
| `treatments` | `id`, `name`, `description`, `durationMinutes`, `priceGrosz` (100 grosz = 1 PLN) |

This single-clinic response includes all active, compatible pairs without
pagination. For a dentist, use `treatmentIds` to find treatments. For a
treatment, find dentists whose list contains its ID. Both arrays are empty
if there are no pairs. The response omits weekly shifts and makes no
guarantee about appointment availability.

### Authentication endpoints

All paths below start with `/api/v1`. Send JSON for requests with bodies.
Every `POST` and `PATCH` below requires the exact frontend `Origin` header
(`http://localhost:5173` by default), including cookie-based requests.
For **bearer** access, send `Authorization: Bearer <accessToken>`. **Live**
also checks session ownership, revocation, and expiry in MongoDB.

| Request | Access and input | Success |
| --- | --- | --- |
| `POST /auth/register` | Public. `firstName`, `lastName`, `email`, `password`, optional `language` (`pl` or `en`). | `201` with `data.emailVerified: false`. Sends a verification email. |
| `POST /auth/verify-email` | Public. `token` from the fragment of the email link. | `204`. Consumes the single-use token. |
| `POST /auth/resend-verification` | Live bearer. No body. | `204`. Replaces the link for an unverified account. |
| `POST /auth/login` | Public. `email`, `password`, optional boolean `rememberMe` (default `false`). | `200` with `data.accessToken` and a refresh cookie. |
| `POST /auth/refresh` | Refresh cookie. No body. | `200` with `data.accessToken` and a replacement cookie. |
| `POST /auth/logout` | Refresh cookie. No body. | `204`. Revokes the matching session and clears the cookie. |
| `GET /admin/access` | Live administrator bearer. | `204`. Authorizes the administrator panel. |

Public registration always creates a `patient`. Names must be 1–80 characters
after trimming. The API trims and lowercases email addresses and accepts
passwords of 12–128 characters without trimming. Unknown fields, including
`role`, fail validation. Only the [initialization script](../README.md#create-an-administrator)
can create an `administrator`.

Access tokens last 15 minutes. The `__Host-dentcore` cookie is `Secure`,
`HttpOnly`, and `SameSite=Strict`, with path `/` and no `Domain`. Each
successful refresh replaces the token without extending the session's expiry.
See [ADR 002](decisions/002-authentication-and-session-management.md) for lifetimes.

Common [Problem Details](#api-03--errors) codes include `INVALID_INPUT` (422),
`EMAIL_IN_USE` (409), `INVALID_LINK` (422), `INVALID_CREDENTIALS` (401),
`UNAUTHORIZED` (401), `FORBIDDEN` (403), and `INVALID_ORIGIN` (403).
If SMTP delivery fails after registration, `MAIL_UNAVAILABLE` (503) means
the account exists; sign in and request a replacement link. Per-IP limits
over 15 minutes are 10 combined registrations/resends, 20 logins, 30 link
confirmations, and 120 refreshes. Excess requests return `RATE_LIMITED` (429).

### Current user endpoints

Both endpoints use the `/api/v1` prefix and require an active account.
The bearer token identifies the user. Updates also require the configured
frontend `Origin` and a live session.

| Request | Access and input | Success |
| --- | --- | --- |
| `GET /users/me` | Bearer. | `200` with `firstName`, `lastName`, `email`, `language`, `emailVerified`, and `role` in `data`. |
| `PATCH /users/me` | Live bearer. `language` (`pl` or `en`). | `204`. Saves the account language. |

## API-02 — Successful responses

Return JSON with a top-level `data` field containing the resource or list.
An empty collection returns an empty list in `data`. Paginated responses
also include `meta` with `page`, `limit`, `total`, and `totalPages`.

Use `200 OK` for a successful response with content, `201 Created` when
creating a resource, and `204 No Content` when there is no response body.
A `204` response has no envelope.

## API-03 — Errors

Return [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html)
as `application/problem+json` at the top level, outside the success envelope.
Use `type`, `title`, `status`, and `detail`, plus a stable `code` extension
that the frontend can map to Polish and English messages.

| Status | Meaning |
| --- | --- |
| 400 | Malformed request, such as invalid JSON |
| 401 | Missing or invalid authentication |
| 403 | Authenticated caller lacks permission |
| 404 | Resource not found |
| 409 | Conflict with current state, such as an occupied appointment time |
| 422 | Well-formed input that fails validation |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

For example, if two patients try to reserve the same time, the losing request
receives `409` with `code` set to `APPOINTMENT_CONFLICT`. This lets the
calendar prompt the patient to select another time without exposing the
other patient's details.

## API-04 — Pagination and calendar ranges

Use offset-based pagination with `page` and `limit` for list views. For
example, `GET /api/v1/appointments?page=2&limit=20` requests the second page
of 20 appointments. Apply filters and a stable sort before selecting the
page. Report totals for the filtered results visible to the caller.

Calendar availability uses a bounded date range instead of numbered pages
so the calendar can show the complete requested interval.

## API-05 — Appointment operations

Use `PATCH` for ordinary edits and dedicated `POST` operations for lifecycle
changes. A generic edit must not bypass the [booking rules](business-rules.md)
or [session checks](decisions/002-authentication-and-session-management.md#sensitive-actions).

| Example request | Behavior |
| --- | --- |
| `POST /api/v1/appointments` | Validate and reserve a visit |
| `PATCH /api/v1/appointments/{id}` | Edit permitted fields, such as an administrator's internal notes |
| `POST /api/v1/appointments/{id}/cancel` | Apply cancellation permissions and release the time |
| `POST /api/v1/appointments/{id}/reschedule` | Validate the replacement time and preserve the original visit if the move fails |
| `POST /api/v1/appointments/{id}/mark-no-show` | Let an administrator correct attendance |

## API-06 — OpenAPI and Swagger UI

Document operations, parameters, request and response schemas, authentication
requirements, and error examples in OpenAPI. Use Swagger UI to explore the
same specification interactively during development and the university demo.
