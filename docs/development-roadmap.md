# DentCore — Development roadmap

Follow the milestones in order and track completed tasks in [progress.md](progress.md).
The first three milestones deliver the [assignment features](scope.md#assignment-coverage).
Milestone 4 verifies the submission. Milestone 5 covers the remaining
[clinic features](scope.md#selected-clinic-extensions).

Use the [development workflow](development.md) for each task. Add tests for
critical rules as they are built and update the [API documentation](api.md)
when an endpoint changes. Each row has an observable completion criterion.

## 1. Project setup, sign-in, and catalogue

**Assignment focus:** FR-12–FR-13, NFR-03–NFR-04.

| ID | Task | Depends on | Done when |
| --- | --- | --- | --- |
| 1.1 | Set up the pnpm workspace, strict TypeScript, applications, shared packages, and CI checks. | — | The frontend, API, and scheduler start independently. A clean install passes the initial checks. |
| 1.2 | Configure Compose, MongoDB, Mailpit, and a disposable test database. | 1.1 | A test transaction rolls back successfully and a sample email reaches the local inbox. |
| 1.3 | Add patient registration, email verification, login, refresh rotation, logout, role checks, and administrator initialization. | 1.2 | A patient verifies via Mailpit. A revoked session cannot refresh. A patient cannot perform an administrator action. |
| 1.4 | Add fictional dentists, treatments, weekly shifts, and catalogue pages with Polish and English support. | 1.2 | Both dentist-first and treatment-first selection produce a compatible pair. A missing English description falls back to Polish. |

Start with repeatable sample data so the calendar can be built before the
administrative catalogue editors.

## 2. Appointment booking

**Assignment focus:** FR-01–FR-07, FR-14, NFR-01–NFR-05.

| ID | Task | Depends on | Done when |
| --- | --- | --- | --- |
| 2.1 | Calculate availability for a bounded date range. | 1.4 | Tests cover split shifts, absences, existing visits, Warsaw time changes, minimum notice, and the 90-day horizon. |
| 2.2 | Implement backend booking checks, snapshots, occupied units, and concurrency protection. | 1.3, 2.1 | Concurrent conflicts for either a patient or a dentist produce one booking and one `409`. Adjacent visits succeed. |
| 2.3 | Connect FullCalendar and the guided booking flow. | 2.1, 2.2 | Guests can switch views and retain their choices through sign-in. Occupied slots expose no patient details. |
| 2.4 | Confirm the visit and send a localized email after commit. | 2.3 | The saved visit contains the required patient details by reference, appears on the calendar, and produces one confirmation in Mailpit. A conflicting request produces none. |

**Checkpoint:** Use two browser sessions to select the same opening. Show
the second patient how to choose another time without restarting the flow.

## 3. Reservation management

**Assignment focus:** FR-08–FR-13, NFR-02–NFR-04.

| ID | Task | Depends on | Done when |
| --- | --- | --- | --- |
| 3.1 | Build the administrator calendar and reservation list. | 2.4 | An administrator can find a visit using filters, sorting, and pagination. |
| 3.2 | Add appointment editing, cancellation, and internal notes. | 3.1 | Cancellation releases the time, a conflicting edit preserves the original visit, and patients cannot read internal notes. |
| 3.3 | Add patient history, cancellation, and direct rescheduling. | 3.2 | Patients see only their own visits. Tests cover the exact 24-hour boundary and a rejected move. |
| 3.4 | Run automatic completion in the independent scheduler and support no-show corrections. | 2.2 | Restarting the scheduler catches up overdue visits without overwriting cancellations or no-shows. |

**Checkpoint:** Demonstrate every FR-01–FR-14 item using the
[coverage table](scope.md#assignment-coverage). Fix any missing requirement
before taking on additional clinic features.

## 4. Verification and submission

| ID | Task | Depends on | Done when |
| --- | --- | --- | --- |
| 4.1 | Exercise the patient and administrator workflows in Playwright. | 3.1–3.4 | Booking, confirmation, management, and cancellation pass end to end. Direct unauthorized API requests fail. |
| 4.2 | Check accessibility, localization, and responsive layouts. | 4.1 | The booking path works by keyboard and on phone, tablet, and desktop. Both languages show the same appointment time. |
| 4.3 | Finish setup instructions, OpenAPI and Swagger UI, and a short demonstration script. | 4.1 | A clean checkout can start the apps, load fictional data, and reproduce the demo using the documented steps. |
| 4.4 | Fix outstanding defects and rehearse the demo. | 4.2, 4.3 | Quality checks pass, the demo runs from start to finish, and submission notes list any remaining limitations. |

## 5. Remaining clinic features

These features are part of the approved MVP. They can move earlier once
the mandatory assignment requirements are covered.

| ID | Task | Depends on | Done when |
| --- | --- | --- | --- |
| 5.1 | Build clinic administration screens. | 1.4, 2.2 | Administrators can manage dentists, treatments, specializations, shifts, and absences. Changes that conflict with bookings are rejected. |
| 5.2 | Complete account and session controls. | 1.3, 3.3 | Patients can recover passwords, remember sessions, revoke one or more sessions, reactivate accounts, and delete accounts while preserving visit history. |
| 5.3 | Complete the public clinic website. | 1.4, 2.3 | The homepage, profiles, treatment details, opening hours, and contact information lead into the same booking flow. |
