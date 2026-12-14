# DentCore — User experience

**Status:** UX-01 through UX-07 accepted.

## Navigation

| Area | Entry point and navigation | Main tasks |
| --- | --- | --- |
| Public website (UX-01) | Clinic homepage with a prominent booking action | Explore treatments, dentist profiles, clinic information, contact details, and opening hours. |
| Patient panel (UX-04) | Top navigation shared with the public website | Review the next visit, open upcoming appointments or history, book a visit, and manage account settings. |
| Administration panel (UX-05) | Calendar landing page with sidebar navigation | Manage reservations, dentists, treatments, specializations, weekly schedules, time off, and account settings. |

The homepage highlights featured treatments and dentists. Patients can start
booking from the homepage, a treatment page, or a dentist profile. A booking
started from a detail page carries that selection into the first step.

## Booking flow

**UX-02 — Guided booking with a summary.** Keep a summary beside the current
step on desktop. On mobile, make it collapsible so the calendar has room.
As the patient makes selections, show the dentist, treatment, duration, price
in PLN, and appointment date and time in the clinic's time zone.

1. **Choose a dentist and treatment.** Start with either. Limit the second
   list to compatible options.
2. **Choose a time.** Offer day, week, and month views. Distinguish available
   and occupied times with text as well as color. Public views never show
   another patient's details.
3. **Sign in if needed (UX-03).** Ask guests to sign in or register after
   selecting a time. Preserve their choices through email verification.
   Explain that the selected time is still available to other patients.
4. **Review and confirm.** Show the selections and patient details. The
   backend applies the [booking checks](business-rules.md#br-05--validation-and-automatic-confirmation).
   Show confirmation only once the booking succeeds.

If the selected time becomes unavailable, return to the calendar with the
dentist and treatment still selected. Explain what changed and show current
openings. For example, a patient who verifies their email after someone else
books 10:30 can choose another time without repeating the first step.

## Visual direction

**UX-06 — Modern healthcare.** Use Inter, generous spacing, and clear
headings. Keep the same visual identity in the denser administration calendar.

| Color | Value | Role |
| --- | --- | --- |
| Teal | `#0D9488` | Brand accent and selection indicators |
| Navy | `#0F172A` | Headings and primary text |
| Soft white | `#F8FAFC` | Page background |

**UX-07 — Light theme for the MVP.** Define semantic design tokens for
surfaces, text, actions, focus, and appointment states. Components refer
to these roles so a future dark theme can supply different values. Check
contrast for text, controls, and calendar states in both interface languages.
