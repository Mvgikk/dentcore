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
