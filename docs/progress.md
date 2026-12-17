# DentCore — Progress

**Next:** 2.1 — Calculate appointment availability for a bounded date range.

Check off each task when its [roadmap](development-roadmap.md) acceptance
criteria pass. Update the next task in the same change.

## Planning and design

- [x] Define the [MVP scope](scope.md) and [business rules](business-rules.md).
- [x] Design the [database](database-design.md) and [independent scheduler](decisions/001-automatic-completion.md).
- [x] Agree on [authentication and session management](decisions/002-authentication-and-session-management.md).
- [x] Define the [backend architecture](backend-architecture.md) and [REST API conventions](api.md).
- [x] Define the [frontend architecture](frontend-architecture.md) and [user experience](user-experience.md).
- [x] Select the [development and testing workflow](development.md) and organize the roadmap.

## 1. Project setup, sign-in, and catalogue

- [x] 1.1 Initialize the workspace, applications, shared packages, and CI.
- [x] 1.2 Configure MongoDB, Mailpit, and the test database.
  Verified Compose startup, SMTP delivery to Mailpit, and transaction rollback
  on a disposable MongoDB replica set with Testcontainers.
- [x] 1.3 Implement registration, verification, authentication, and roles.
  Verified the bilingual browser flow through Mailpit, concurrent refresh
  rotation, logout, and administrator access checks.
  Uses [shared DTOs](walkthroughs/003-authentication-and-roles.md#shared-dto-follow-up)
  and a [users module](walkthroughs/003-authentication-and-roles.md#users-module-follow-up)
  for account persistence, profiles and preferences.
  [Awaited verification events](walkthroughs/003-authentication-and-roles.md#email-notifications-follow-up)
  connect registration and resend to localized email delivery.
- [x] 1.4 Add fictional clinic data and the [bilingual catalogue](walkthroughs/004-clinic-catalogue.md).
  Verified repeatable seeding, split shifts, both selection paths, URL
  recovery and Polish fallback for a missing English description.

## 2. Appointment booking

- [ ] 2.1 Calculate appointment availability.
- [ ] 2.2 Validate bookings and prevent concurrent overlaps.
- [ ] 2.3 Connect the calendar and guided booking flow.
- [ ] 2.4 Confirm visits and verify localized emails in Mailpit.

## 3. Reservation management

- [ ] 3.1 Build the administrator calendar and reservation list.
- [ ] 3.2 Support edits, cancellations, and internal notes.
- [ ] 3.3 Add patient history, cancellation, and rescheduling.
- [ ] 3.4 Automate completion and support no-show corrections.

## 4. Verification and submission

- [ ] 4.1 Verify patient and administrator workflows end to end.
- [ ] 4.2 Check accessibility, localization, and responsive layouts.
- [ ] 4.3 Finish setup instructions, API documentation, and the demo script.
- [ ] 4.4 Fix defects, run quality checks, and rehearse the submission.

## 5. Remaining clinic features

- [ ] 5.1 Build clinic administration screens.
- [ ] 5.2 Complete account and session controls.
- [ ] 5.3 Complete the public clinic website.
