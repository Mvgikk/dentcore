# Frontend architecture

DentCore's [public website, patient panel, and administration panel](user-experience.md)
share one React application in `apps/frontend`. Vite builds the TypeScript
frontend. FullCalendar provides the day, week, and month views. The browser
communicates with the backend through the [versioned REST API](api.md).

## Accepted decisions

| ID | Choice | Responsibility |
| --- | --- | --- |
| FE-01 | React Router | Route-level pages, layouts, and navigable URL state |
| FE-02 | TanStack Query | Fetching, caching, and refreshing server data |
| FE-03 | Axios | HTTP requests, access tokens, and coordinated token refresh |
| FE-04 | React Hook Form and Zod | Form state, field validation, and feedback before submission |
| FE-05 | i18next and react-i18next | Polish and English interface text and language switching |
| FE-06 | Radix Primitives with SCSS Modules | Accessible interaction patterns with custom styling |
| FE-07 | Lucide React | Consistent icons for navigation and actions |

## Proposed organization

Keep the code for each feature together. For example, the booking feature
owns the selection steps and confirmation form, while the calendar feature
displays time slots in both patient and administrator views.

| Directory under `apps/frontend/src` | Contents |
| --- | --- |
| `app` | Router and application providers |
| `pages`, `layouts` | Screens that compose features and shared navigation |
| `features` | Auth, account, booking, calendar, availability, appointments, dentists, treatments, specializations, and time off |
| `components` | Reusable controls and styled Radix primitives |
| `lib` | Shared Axios client and library configuration |
| `locales` | Polish and English interface translations |
| `styles`, `assets` | Design tokens, global styles, and static assets |

## State and data flow

- React Router holds navigable state such as the page, sorting, and filters
  for an appointment list. Local React state handles temporary interactions
  such as opening a dialog.
- TanStack Query owns data returned by the API. Keep public, patient, and
  administrator results separate. Clear private cached data on logout or
  account change.
- React Hook Form uses Zod schemas from the [shared HTTP contracts](backend-architecture.md#shared-http-contracts).
  Derive form fields from a request schema when a value comes from elsewhere
  in the UI. For example, registration adds the language selected in the header.
  Keep translated feedback in React. The API validates the complete request.
- Use `ApiResponse<T>` with the shared response DTO for Axios JSON results.
  The type describes the expected payload at compile time. The server maps
  the public fields explicitly.
- Translate interface labels and [API error codes](api.md#api-03--errors)
  with react-i18next. For clinic content, follow the
  [Polish fallback rules](business-rules.md#br-11--language-and-regional-settings).

### Booking flow

Both [booking paths](business-rules.md#br-01--booking-workflow) lead to the
same calendar. The availability query depends on the dentist, treatment,
visible date range, and signed-in patient where applicable. Display times in
`Europe/Warsaw` and distinguish occupied slots with labels as well as color.

Keep the dentist, treatment, and selected time through sign-in and email
verification. Refresh availability when the patient returns, since the
selected time may have been taken or conflict with another visit on the
patient's account.

After a successful booking, refresh the affected availability and appointment
queries. If the API returns `409 APPOINTMENT_CONFLICT`, keep the dentist and
treatment selections, refresh the slots, and ask the patient to choose another
time. Only show confirmation after the API accepts the reservation.

### Session refresh

Follow [ADR 002](decisions/002-authentication-and-session-management.md).
Keep the access token in memory. If several requests in the same tab need
a new access token, have them wait for one refresh request. This prevents
them from competing to rotate the same refresh token. Retry an eligible
request at most once after successful refresh. A rejected refresh ends the
local session rather than starting another refresh attempt.
