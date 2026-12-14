# DentCore — MVP scope

DentCore serves one dental clinic with multiple dentists. Patients can find
a suitable dentist and treatment, book a visit, and manage their own appointments.
Administrators manage the clinic calendar and the resources that determine
availability.

The [assignment coverage](#assignment-coverage) below maps the university
requirements to features that can be demonstrated at submission.
The [business rules](business-rules.md) describe how booking and scheduling work.
The [user experience](user-experience.md) covers the public website, booking
flow, patient navigation, and administration panel.
The term **treatment** means a bookable dental service in the assignment,
including consultations and examinations.

## Delivery constraints

- One developer has approximately one month to complete the assignment.
  The [roadmap](development-roadmap.md) defines milestones and acceptance
  criteria. The [progress tracker](progress.md) records completed work.
- Documentation is required, with no prescribed format. Project documentation
  and source code are in English.
- Public deployment is not required for submission. AWS deployment can follow later.
- Use fictional patient data only.
- Prioritize the mandatory assignment requirements if time becomes limited.

## Roles and responsibilities

| Actor | Responsibilities and access |
| --- | --- |
| Guest | Browse the clinic website and select a dentist, treatment, and time. Sign in or register and verify the account email before confirming. |
| Patient | Book appointments, view upcoming visits and personal history, and cancel or reschedule their own eligible bookings. Deactivate their account, reactivate it through email verification, or permanently delete it. |
| Administrator | Manage all reservations, including edits, cancellations, filtering, sorting, and internal notes. Manage dentists, specializations, treatments, working hours, and time off. |

Administrators maintain [dentist profiles](database-design.md#db-03--dentist-profiles-schedules-and-treatments),
weekly schedules, and treatment assignments. Public profiles include a photograph,
professional biography, qualifications, and multiple specializations. Dentists
do not need login accounts in the MVP.

Public calendars may show occupied times but must never expose patient details.
Patients can access only their own reservation details. Internal notes are for
administrators and must not contain clinical documentation.

## Assignment coverage

| Requirement | What the submission should demonstrate |
| --- | --- |
| FR-01–FR-03 | Switch between day, week, and month views and distinguish available from occupied times. |
| FR-04–FR-07 | Select a time, supply first name, last name, and email, and see the booking on the calendar after backend validation and confirmation. |
| FR-08–FR-11 | As an administrator, view all reservations, filter and sort them, edit or cancel a visit, and add an internal note. |
| FR-12–FR-13 | Sign in as a patient or administrator. Verify that a patient cannot access administrative functions. |
| FR-14 | Receive an automatic confirmation email after a successful booking. |
| NFR-01–NFR-02 | Complete the booking workflow on desktop, tablet, and phone. |
| NFR-03–NFR-04 | Reject invalid requests and unauthorized access on the backend, including attempts to access another patient's booking. |
| NFR-05 | Account for growth in users and appointments when designing calendar queries. The assignment specifies no numerical performance target. |

## Selected clinic extensions

- Support both dentist-first and treatment-first booking.
- Offer treatments with fixed prices in PLN and durations in 15-minute increments.
- Calculate availability using individual weekly shifts, time off, treatment
  duration, and existing bookings. Prevent overlaps for both patients and
  dentists, including under concurrent requests.
- Provide patient accounts, appointment history, cancellation, and direct rescheduling.
- Support email verification, “Remember me”, and password recovery with a
  choice to sign out of all devices. The active-session screen lets users
  revoke individual sessions or all other sessions at once.
- Complete past visits automatically and let administrators record no-shows.
- Support Polish by default and English as an option for the UI and confirmation emails.
- Remember language preferences and use Polish for any missing English
  [catalogue or profile translations](database-design.md#db-04--translations-specializations-and-language-preferences).

## Technical direction

The TypeScript project uses a pnpm monorepo with three applications:

- A [React frontend](frontend-architecture.md) built with Vite, FullCalendar,
  Radix Primitives, SCSS, and CSS Modules.
- A [modular Node.js and Express backend](backend-architecture.md) exposing
  a [versioned REST API](api.md) under `/api/v1`.
- An [independent scheduler](decisions/001-automatic-completion.md) for
  automatic appointment completion.

The API and scheduler share internal packages for business rules, database
access, and configuration. Each builds and runs independently and will have
its own container.

The [authentication architecture](decisions/002-authentication-and-session-management.md)
combines short-lived JWT access tokens with server-managed refresh sessions.
The [MongoDB design](database-design.md) uses Mongoose and covers six domain collections,
refresh sessions, booking history, and overlap prevention.
The [development and testing workflow](development.md) runs Mailpit and a
single-node MongoDB replica set in Docker Compose for local email testing
and [multi-document transactions](database-design.md#db-06--transactions-and-time-off).

## Outside the MVP

- Dentist logins and a personal schedule view are possible future extensions.
- Multiple clinic locations, online payments, calendar integrations, reminders,
  and analytics are outside the initial scope.
- Electronic medical records, diagnoses, and clinical documentation are excluded.
