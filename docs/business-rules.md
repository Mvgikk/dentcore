# Appointment business rules

These rules refine the [MVP scope](scope.md). They describe expected behavior
independently of database schemas, API endpoints, and UI components.

## BR-01 — Booking workflow

Patients can start with either a treatment or a dentist:

- **Treatment first:** choose a treatment, then a dentist who offers it.
- **Dentist first:** choose a dentist, then a treatment offered by that dentist.

Both paths lead to the same availability calendar for the selected pair.
Guests can select a time before signing in. The [booking flow](user-experience.md#booking-flow)
preserves the selection through authentication and email verification.
Selecting a time does not reserve it. The backend rechecks availability
when the patient confirms.

Patients may sign in before verifying their email address. To confirm, they
must be signed in and have verified their email. Each reservation requires
the patient's first name, last name, and email address.

## BR-02 — Start times and duration

Appointments start on quarter-hour boundaries: `:00`, `:15`, `:30`, or `:45`.
Each treatment has a duration that is a positive multiple of 15 minutes. The
entire visit must fit within an available interval for the selected dentist.

For example, if the dentist is free from 09:30 until 10:30, a 45-minute treatment
can start at 09:30 or 09:45. A 10:00 start would run past 10:30, and a 90-minute
treatment cannot fit anywhere in that interval.

## BR-03 — Weekly working hours

Each dentist has an individual recurring weekly schedule. A day can contain
zero, one, or multiple shifts. Gaps between shifts are unavailable.

For example, with shifts of 08:00–12:00 and 13:00–17:00, a 60-minute visit
cannot start at 11:30 because it would overlap the break.

## BR-04 — Time off

Administrators can record full-day and partial-day absences for each dentist.
Time off takes precedence over recurring working hours. No new appointment
may overlap an absence.

Reject time off or a change to working hours if it would conflict with a
confirmed appointment. Show the administrator which reservations need attention.
The existing schedule remains in effect until the conflicts are resolved and
the change is accepted.

## BR-05 — Validation and automatic confirmation

The calendar shows availability at the time it was requested. The backend must
validate each booking again before confirmation:

- Check authentication, permissions, and required patient information.
  Verify that the patient's account is active and their email is verified.
- Verify that the dentist and treatment are active and that the dentist offers
  the selected treatment.
- Check the start time, treatment duration, booking horizon, shifts, and time off.
- Prevent overlaps for both the dentist and the patient, even when competing
  requests arrive simultaneously. A patient cannot book overlapping visits
  with different dentists.

Only a successfully reserved appointment becomes `CONFIRMED`. No administrative
approval is required. The appointment appears on the calendar and triggers an
automatic confirmation email. A failed reservation must not trigger that email.

## BR-06 — Appointment lifecycle

| Status | Meaning |
| --- | --- |
| `CONFIRMED` | The reservation succeeded and holds the time for the patient. |
| `COMPLETED` | The scheduled end time has passed without a cancellation or recorded no-show. |
| `CANCELLED` | The reservation was cancelled. Its time is released and its history is retained. |
| `NO_SHOW` | An administrator recorded that the patient did not attend. |

Once its scheduled end time is reached, a `CONFIRMED` appointment is due for
automatic completion. No administrator action is required. Automatic completion
does not verify attendance, so an administrator may correct `COMPLETED` to
`NO_SHOW`. Automatic completion must never overwrite `CANCELLED` or `NO_SHOW`.

## BR-07 — Cancellation

Patients may cancel only their own appointments and must do so at least 24 hours
before the scheduled start. Administrators may override this deadline.

For example, for a Thursday 14:00 appointment in a week without a clock change,
Wednesday 14:00 is allowed; Wednesday 14:01 is too late.

## BR-08 — Direct rescheduling

Patients may change only the date and time of their own appointments. The
dentist and treatment stay the same. The 24-hour deadline applies to the original
start time. The replacement time must pass the booking checks in
[BR-05](#br-05--validation-and-automatic-confirmation), including the minimum
notice and booking horizon in [BR-09](#br-09--booking-horizon).
If the move fails, the original reservation must remain intact.

## BR-09 — Booking horizon

Appointments must start at least two hours and at most 90 days after booking.
Same-day visits are allowed. For example, at 09:10 the earliest possible start
is 11:15 because 11:10 is not a quarter-hour boundary.

## BR-10 — Treatment pricing

Each treatment has a fixed price in PLN. The MVP displays prices without collecting payments.

Each appointment retains the treatment name, price, and duration agreed at
booking. Changes to these catalogue values apply only to new bookings.
Appointment history shows the original treatment details alongside the current
names from the linked profiles while those profiles exist.

For example, if a 45-minute cleaning booked for 250 PLN later costs 300 PLN
and takes 60 minutes, the existing appointment still shows 250 PLN and reserves
45 minutes.

## BR-11 — Language and regional settings

The interface defaults to Polish and can be switched to English. Remember the
selection in the browser for guests and in the user profile for signed-in
users. Confirmation emails use the patient's saved language.

Administrators must provide Polish text for translated catalogue and profile
fields. English translations are optional. If an English description is
missing, show its Polish version while keeping the English name and interface
where available.

Both languages use the clinic's `Europe/Warsaw` time zone, a 24-hour clock,
and Monday as the first day of the week. Changing language does not change
appointment times or currency. Weekly shifts follow Warsaw local time across
daylight saving changes. Store appointment start and end instants in UTC.

## BR-12 — Dentist and treatment deactivation

Administrators can deactivate and reactivate dentists and treatments. Inactive
entries are unavailable for new bookings and hidden from public selection.
Deactivation preserves appointment history.

Reject dentist deactivation while the dentist has upcoming confirmed visits.
The administrator must resolve those reservations first. Deactivation never
automatically cancels them.

Administrators may deactivate a treatment even if it has upcoming bookings.
The clinic honors those bookings at their scheduled times using the original
treatment name, price, and duration.

## BR-13 — Patient account closure

Patients must resolve all upcoming confirmed visits before deactivating or
permanently deleting their account. Neither action cancels a visit or bypasses
the [24-hour cancellation deadline](#br-07--cancellation).

- **Deactivation** disables access but retains the profile and appointment
  history. To reactivate the account, the patient must complete a dedicated
  email verification process. Signing in alone does not reactivate it.
- **Permanent deletion** removes the account and cannot be reversed. The clinic
  retains appointment records without the patient reference or identifying
  information in internal notes. Administrators see a localized "Deleted patient"
  label instead of the patient's name.

See [DB-02](database-design.md#db-02--deactivation-and-account-deletion) for
how these actions affect stored records.

## BR-14 — Account access and session management

Public registration creates patient accounts only. Administrators are
provisioned through a dedicated initialization script.

Users can select “Remember me” at sign-in and review their active sessions.
They can revoke a single session or sign out of all other sessions while
keeping the current one.

During email-based password recovery, ask whether to sign out of all devices.
If the user agrees, a successful reset revokes every existing session, including
any on the current device. Otherwise, existing sessions are unaffected.

Revocation immediately blocks refreshes and sensitive actions. An existing
access token can still authorize ordinary requests until expiry, as described in
[ADR 002](decisions/002-authentication-and-session-management.md).
