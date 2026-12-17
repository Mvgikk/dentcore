# Database design

## Collection relationships

The six domain collections support both booking paths. A seventh collection,
`sessions`, supports authentication. Recurring shifts, treatment snapshots, and
occupied time units are embedded in their parent documents.

```mermaid
erDiagram
    users ||..o{ sessions : owns
    users |o..o{ appointments : books
    dentists ||..o{ appointments : provides
    treatments ||..o{ appointments : describes
    dentists ||..o{ timeOff : has
    dentists }o..o{ treatments : offers
    dentists }o..o{ specializations : practices
```

Each appointment has one dentist and one treatment. A patient account is required
at booking, but a historical visit can outlive that account after permanent
deletion. The two many-to-many relationships use ID lists on the dentist.

## Conceptual fields

Each document has its own ID. The fields below describe the conceptual model.

| Collection | Fields |
| --- | --- |
| `users` | First name, last name, email, email verification status, password hash, role (patient or administrator), account status, preferred language |
| `sessions` | User ID, refresh token hash, creation, last refresh, expiry and revocation times, remember-me preference, device description |
| `dentists` | First name, last name, photograph, biography, qualifications, specialization IDs, treatment IDs, weekly working hours, active status |
| `treatments` | Name, description, duration in minutes, fixed price in PLN, active status |
| `specializations` | Name |
| `appointments` | Patient ID, dentist ID, treatment ID, treatment snapshot, start and end instants, occupied units, status, internal notes |
| `timeOff` | Dentist ID, start and end instants |

For example, to find openings for a 45-minute cleaning, start with the
dentist's shifts, subtract overlapping absences and confirmed visits, then
keep quarter-hour starts with 45 uninterrupted minutes available. For a
signed-in patient, also exclude times that overlap their own confirmed visits.

## Account credentials

`users.email` is unique after trimming and lowercasing. Store the salted
scrypt hash in `passwordHash`. An unverified patient has a `verificationHash`
and `verificationExpiresAt` on the same document. Verification conditionally
updates the active account and removes both fields in a single write. A
sparse unique index allows verified users to omit the hash.

## Refresh sessions

Each login has a separate session so users can revoke one without affecting
the others. The [authentication decision](decisions/002-authentication-and-session-management.md)
describes when the API reads this collection.

The active-session screen lists only the signed-in user's unexpired, unrevoked
sessions. Identify the current session and show a device description and last
refresh time. The latter is not a last-activity timestamp because ordinary
API requests do not update the session. Never expose the refresh token hash.

Use the [session lifetimes in ADR 002](decisions/002-authentication-and-session-management.md#lifetimes)
to set expiry. Each successful refresh replaces the current refresh token
hash in the same session. The conditional update matches the current hash
and checks expiry and revocation, so only one concurrent rotation succeeds.
Both opaque token types use 32 random bytes and SHA-256 digests. A TTL
index eventually removes expired sessions; authorization checks the expiry
itself because TTL cleanup is asynchronous.

Check session ownership, expiry, and revocation on refresh and before
[sensitive actions](decisions/002-authentication-and-session-management.md#sensitive-actions).
When revoking all other sessions, exclude the session identified by the
verified token. When the user opts to revoke all sessions during password
recovery, commit the password change and revocations together.
On account deletion, remove the user's session records along with the account.

## DB-01 — Appointment references and booking history

**Status:** Accepted

An appointment identifies the people involved by reference and preserves the
treatment details agreed at booking. A snapshot is a copy of selected values
stored in the appointment when the booking is confirmed.

| Related record | Stored in the appointment | Displayed in appointment history |
| --- | --- | --- |
| Patient | User ID until permanent deletion | Current profile name, or "Deleted patient" after deletion |
| Dentist | Dentist ID | Current name from the dentist's profile |
| Treatment | Treatment ID and a snapshot of the name, price in PLN, and duration | Treatment details from the snapshot |

Profile corrections appear in past and upcoming appointments without copying
personal names into every booking. The treatment ID links the visit to the
catalogue, while the snapshot preserves what the patient booked even after a
treatment is renamed, repriced, or given a different duration.

When a patient [reschedules](business-rules.md#br-08--direct-rescheduling),
the appointment keeps its snapshot. Availability for the replacement time
must use the booked duration, even if the catalogue duration has changed.

## DB-02 — Deactivation and account deletion

**Status:** Accepted

| Action | Upcoming confirmed visits | Effect on stored records |
| --- | --- | --- |
| Deactivate dentist | Block until resolved | Keep the dentist profile and appointment references. |
| Deactivate treatment | Honor existing visits; block new bookings | Keep the catalogue record and original appointment snapshots. |
| Deactivate patient account | Block until resolved | Keep the profile and references. Require email verification to reactivate. |
| Delete patient account | Block until resolved | Remove the account, patient references, and identifying information in internal notes. Retain the visits. |

The booking and closure checks must hold even when requests arrive together.
For example, a new booking and deletion of the same patient account cannot
both succeed. The same constraint applies to dentist deactivation.

New bookings require a patient reference. Its absence is valid in retained
history after permanent deletion. The dentist, appointment time, status, and
treatment snapshot remain available without a patient lookup. A later account
registration must never restore the link to those visits.

## DB-03 — Dentist profiles, schedules, and treatments

**Status:** Accepted

Each document in `dentists` represents one dentist. The public profile includes
a photograph, professional biography, qualifications, and multiple specializations.
Specializations describe expertise. The assigned treatments determine what a
patient can book with that dentist.

### Embedded working hours

Embed the [recurring weekly schedule](business-rules.md#br-03--weekly-working-hours)
in the dentist document. Each weekday can have zero or more shifts expressed
in Warsaw local time. For example, Monday can contain 08:00–12:00 and
13:00–16:00, leaving a one-hour break.

The schedule belongs to one dentist and covers a single repeating week.
MongoDB can update the entire weekly schedule in one atomic document write.
Checking for conflicts with existing appointments is still required.

### Treatment references

Store an array of treatment IDs in each dentist document. A dentist can offer
multiple treatments, and several dentists can reference the same treatment.
Both booking paths use this one list of assignments:

- **Dentist first:** look up the active treatments referenced by the dentist.
- **Treatment first:** find active dentists whose list contains the selected
  treatment ID.

The treatment catalogue owns current names, prices, and durations. Dentist
profiles reference those values, while confirmed appointments preserve the
[booking snapshot](#db-01--appointment-references-and-booking-history).

## DB-04 — Translations, specializations, and language preferences

**Status:** Accepted

### Translated content

Embed translations alongside each field in the document that owns it. For
example, a treatment name can contain `pl` ("Konsultacja stomatologiczna") and
`en` ("Dental consultation"). Polish is required and English is optional.
Apply the [language fallback](business-rules.md#br-11--language-and-regional-settings)
independently to each field.

| Collection | Examples of translated fields |
| --- | --- |
| `treatments` | Name and description |
| `dentists` | Professional biography and qualification descriptions |
| `specializations` | Specialization name |

### Specialization catalogue

Administrators manage specializations in a separate `specializations`
collection. Each dentist references the relevant specialization IDs. This
allows several dentists to share a specialization and lets an administrator
correct its translation in one place. Treatment assignments remain independent
of these references.

### Language preferences

Store the selected language (`pl` or `en`) in each authenticated user's
profile. The backend can read that preference when preparing confirmation
emails. For guests, store the selection in the browser. The default is `pl`.

## DB-05 — Preventing overlapping appointments

**Status:** Accepted. Verify with concurrent requests against MongoDB during implementation.

Embed the occupied 15-minute units in each appointment. This keeps the booking
and its reservation in one document, so moving a visit does not require
releasing and reacquiring separate slot records.

### Deriving occupied units

The backend derives the units from the validated start time and booked duration.
Each unit is a full UTC timestamp for the start of a quarter hour. Include the
appointment start and exclude its end. This works because [BR-02](business-rules.md#br-02--start-times-and-duration)
requires both starts and durations to follow the same 15-minute grid.

| Visit on the same day (clinic time) | Unit starts | Result for the same dentist |
| --- | --- | --- |
| 10:00–11:00 | 10:00, 10:15, 10:30, 10:45 | Existing booking |
| 10:30–11:15 | 10:30, 10:45, 11:00 | Conflicts at 10:30 and 10:45 |
| 11:00–11:30 | 11:00, 11:15 | Can follow the first visit immediately |

### Database constraints

Use two unique compound indexes on `appointments`, each restricted to
`CONFIRMED` appointments:

| Indexed pair | What it prevents |
| --- | --- |
| Dentist ID and each occupied unit | Two patients booking the same dentist at overlapping times |
| Patient ID and each occupied unit | One patient booking overlapping visits with different dentists |

MongoDB's [multikey indexes](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-multikey/)
index each distinct array value. Uniqueness applies across documents, so the
backend must generate every unit rather than accept a list from the client.
The [partial index filter](https://www.mongodb.com/docs/manual/core/index-partial/)
releases the units when a booking leaves `CONFIRMED` while preserving history.

On rescheduling, update the start, end, and derived units in one conditional
write against the original confirmed booking. A conflict must leave the
original reservation intact. A failed booking must not send a confirmation.

### Verification and limits

Verify that only one of two otherwise valid conflicting requests succeeds
for each index. Also test adjacent visits, reuse after cancellation, and a
failed reschedule that preserves the original units.

These indexes compare appointments only. Booking while an administrator
changes working hours, adds time off, or deactivates a record requires
[coordination across documents](#db-06--transactions-and-time-off).

## DB-06 — Transactions and time off

**Status:** Accepted for multi-document transactions, a local single-node
replica set, and a separate `timeOff` collection.

### Time off

Store one absence per document in `timeOff`. Unlike a repeating week, the
number of absences grows over time. Keeping them separate lets the calendar
request just the absences that overlap the displayed range for a dentist.

Use an inclusive start and exclusive end. An absence from 12:00 to 13:00
allows a visit to end at 12:00 or start at 13:00. For a full day, use local
midnight through the next local midnight in `Europe/Warsaw`, then convert both
boundaries to UTC. This also covers days when the clocks change.

### Transaction boundaries

Use a MongoDB transaction when multiple documents must change together or
when a booking depends on a concurrent change to another document.

| Concurrent actions | Required outcome |
| --- | --- |
| Booking or rescheduling vs. conflicting time off or reduced working hours | A confirmed visit cannot fall outside the resulting schedule. |
| Booking vs. dentist deactivation or patient account closure | A new visit and a conflicting deactivation or deletion cannot both succeed. |
| Patient deletion and cleanup of appointment history | Delete the account, remove its appointment references, and remove identifying note content together, or roll back all changes. |

**Proposed coordination mechanism:** A booking and a time-off request could
each read an available schedule and then write to different collections.
Transactions alone would let both succeed. Have both transactions increment
the same schedule revision on the dentist document before checking conflicts.
If a write conflict aborts one transaction, retry the whole transaction with
fresh checks. If the booking committed first, the absence must be rejected;
if the absence committed first, the booking must be rejected.

Apply the same principle to account closure by coordinating on the patient
document. A dentist revision alone cannot protect a patient booking with a
different dentist. Send confirmation emails only after a successful commit
so a transaction retry cannot send a premature confirmation.

### Local development and verification

Run MongoDB as a single-node replica set in Docker Compose. This supports
multi-document transactions locally without providing redundancy.

During implementation, test both orderings of a booking racing with time off
and account closure. Also interrupt deletion during history cleanup and verify
that neither the account nor its appointment references were partially removed.
