# 004 · Clinic catalogue

[Review order](README.md) · [Previous: authentication](003-authentication-and-roles.md) · **Task 1.4** · based on `40999c1`

**Start with the relationship.** A dentist stores the IDs of treatments they
offer. For a dentist-first search, follow those references. For treatment
first, find dentists whose list contains the treatment. With one source for
both paths, changing an assignment only requires one write.

The change creates 17 files and modifies 23, including this guide. No files
were deleted. The stages below follow dependencies rather than edit order.

## 1. Store the clinic and its weekly schedule

| File | Change | What to review |
| --- | --- | --- |
| [`packages/database/src/catalogue.ts`](../../packages/database/src/catalogue.ts) | Created | Defines `Specialization`, `Treatment` and `Dentist`. Translated fields require Polish. Treatments store integer grosz and positive multiples of 15 minutes. `validSchedule()` checks a sorted copy for empty, reversed and overlapping intervals. |
| [`packages/database/src/index.ts`](../../packages/database/src/index.ts) | Modified | `initAppModels()` initializes auth and catalogue models on the supplied connection. Each script can still initialize just the models it needs. |

Shifts use ISO weekdays (Monday = 1) and minutes after midnight in
`Europe/Warsaw`. Lena's Monday shifts are `[480, 720)` and `[780, 1020)`.
The space between them is a lunch break. These are recurring local times;
turning a particular date into available appointment times belongs to task 2.1.

## 2. Load repeatable fictional data

| File | Change | What to review |
| --- | --- | --- |
| [`apps/backend/scripts/catalogue-data.ts`](../../apps/backend/scripts/catalogue-data.ts) | Created | `seedCatalogue()` inserts four specializations and six treatments before the three dentists that reference them. Stable IDs and `$setOnInsert` preserve existing edits, including deactivations. |
| [`apps/backend/scripts/seed-catalogue.ts`](../../apps/backend/scripts/seed-catalogue.ts) | Created | Reads the configured database URI, initializes catalogue models, calls the seed function and closes the connection in `finally`. |
| [`apps/backend/package.json`](../../apps/backend/package.json) | Modified | Runs the script with the same environment loading and workspace import conditions as other backend scripts. |
| [`package.json`](../../package.json) | Modified | Exposes `pnpm run catalogue:seed` at the repository root. Loading fixtures is an explicit action, independent of API startup. |

## 3. Define shared HTTP contracts

| File | Change | What to review |
| --- | --- | --- |
| [`packages/contracts/src/common/language.schema.ts`](../../packages/contracts/src/common/language.schema.ts) | Created | Gives both features one `pl` / `en` schema and inferred `Language` type. |
| [`packages/contracts/src/auth/auth.schemas.ts`](../../packages/contracts/src/auth/auth.schemas.ts) | Modified | Moves language out of auth so the catalogue need not import auth internals. |
| [`packages/contracts/src/auth/dto/register-request.dto.ts`](../../packages/contracts/src/auth/dto/register-request.dto.ts) | Modified | Uses the shared language validator for registration. |
| [`packages/contracts/src/auth/dto/update-language-request.dto.ts`](../../packages/contracts/src/auth/dto/update-language-request.dto.ts) | Modified | Validates preference changes against the same languages. |
| [`packages/contracts/src/auth/dto/user-profile-response.dto.ts`](../../packages/contracts/src/auth/dto/user-profile-response.dto.ts) | Modified | Types the saved preference with the common `Language` type. |
| [`packages/contracts/src/catalogue/dto/catalogue-request.dto.ts`](../../packages/contracts/src/catalogue/dto/catalogue-request.dto.ts) | Created | Infers the query DTO from a strict schema. Omitted language defaults to Polish. |
| [`packages/contracts/src/catalogue/dto/dentist-response.dto.ts`](../../packages/contracts/src/catalogue/dto/dentist-response.dto.ts) | Created | Exposes profile text, specialization names and treatment IDs. Weekly shifts stay internal. |
| [`packages/contracts/src/catalogue/dto/treatment-response.dto.ts`](../../packages/contracts/src/catalogue/dto/treatment-response.dto.ts) | Created | Carries translated text and numeric price and duration so the browser can format them. |
| [`packages/contracts/src/catalogue/dto/catalogue-response.dto.ts`](../../packages/contracts/src/catalogue/dto/catalogue-response.dto.ts) | Created | Combines both arrays without repeating treatment details for each dentist. |
| [`packages/contracts/src/index.ts`](../../packages/contracts/src/index.ts) | Modified | Publishes the catalogue contracts and keeps `Language` available from the package root. |

## 4. Serve active, compatible choices

| File | Change | What to review |
| --- | --- | --- |
| [`apps/backend/src/modules/catalogue/services/catalogue.service.ts`](../../apps/backend/src/modules/catalogue/services/catalogue.service.ts) | Created | `getCatalogue()` loads the three collections in parallel. It removes inactive assignments, dentists with no choices and treatments no remaining dentist offers. `translate()` falls back independently for each field. |
| [`apps/backend/src/modules/catalogue/catalogue.controller.ts`](../../apps/backend/src/modules/catalogue/catalogue.controller.ts) | Created | `list()` parses `req.query`, awaits the service and returns the typed `{ data }` envelope. |
| [`apps/backend/src/modules/catalogue/catalogue.routes.ts`](../../apps/backend/src/modules/catalogue/catalogue.routes.ts) | Created | `catalogueRouter()` registers the public GET handler without a session requirement. |
| [`apps/backend/src/app.ts`](../../apps/backend/src/app.ts) | Modified | `createApp()` injects models into `CatalogueService.create()` and mounts the feature under the shared API prefix. |
| [`apps/backend/src/server.ts`](../../apps/backend/src/server.ts) | Modified | Supplies `initAppModels()` from the live database connection at startup. |

One public response is practical for this small clinic. Paging dentists and
treatments independently could make a valid match appear missing if its
counterpart were on another page. Compatibility only indicates that a
dentist offers a treatment; it says nothing about open time slots.

## 5. Build the two selection paths

| File | Change | What to review |
| --- | --- | --- |
| [`apps/frontend/src/lib/api.ts`](../../apps/frontend/src/lib/api.ts) | Modified | Keeps public catalogue requests and data during account changes. A guest's failed session refresh can otherwise cancel the catalogue request on first load. |
| [`apps/frontend/src/features/catalogue/useCatalogue.ts`](../../apps/frontend/src/features/catalogue/useCatalogue.ts) | Created | Fetches the typed response with `publicApi`, passes the cancellation signal and caches each language separately. |
| [`apps/frontend/src/locales/pl.ts`](../../apps/frontend/src/locales/pl.ts) | Modified | Adds Polish navigation, selection, empty state and error messages. |
| [`apps/frontend/src/locales/en.ts`](../../apps/frontend/src/locales/en.ts) | Modified | Provides matching English labels checked against the Polish resource shape. |
| [`apps/frontend/src/features/catalogue/Catalogue.tsx`](../../apps/frontend/src/features/catalogue/Catalogue.tsx) | Created | Resolves query IDs against current data, rejects stale or incompatible pairs and filters the next choices. `SelectionSummary` shows the pair and `TreatmentDetails` formats minutes and PLN. |
| [`apps/frontend/src/features/catalogue/Catalogue.module.scss`](../../apps/frontend/src/features/catalogue/Catalogue.module.scss) | Created | Styles selectable cards, selected states and the sticky desktop summary. On narrow screens the collapsible summary sits above the choices. |
| [`apps/frontend/src/App.tsx`](../../apps/frontend/src/App.tsx) | Modified | Adds lazy `/dentists` and `/treatments` routes outside the account layout. Both receive the current guest or account language. |
| [`apps/frontend/src/App.module.scss`](../../apps/frontend/src/App.module.scss) | Modified | Marks the current navigation link and moves navigation below the brand and language controls on small screens. |

## 6. Trace a treatment-first visit

1. A guest opens **Zabiegi** and chooses **EN**. `App.tsx` updates the guest
   language. `Catalogue.tsx` calls `useCatalogue('en')`, which uses the
   `['catalogue', 'en']` query key and `publicApi` in `lib/api.ts`.
2. `GET /api/v1/catalogue?language=en` passes through `express.json()` and
   `catalogueRouter()` in `app.ts`. `createCatalogueController().list()`
   parses the query. A bad language reaches the global error handler as
   `422 INVALID_INPUT` before the service queries MongoDB.
3. `getCatalogue()` in `catalogue.service.ts` reads active dentists, active
   treatments and specialization names. The fluoride name has an English
   value, but its description has only `pl`. `translate()` keeps the English
   name and uses the Polish description. `list()` returns `200` with both arrays.
4. TanStack Query supplies `response.data.data` to `Catalogue`. Choosing
   **Fluoride treatment** opens `/dentists?treatment=<id>`. Only Lena and
   Julia have that ID. Selecting Julia adds `&dentist=<id>` and updates
   `SelectionSummary`. Reloading resolves the same IDs from the URL.
5. In reverse, selecting Marek on `/dentists` opens `/treatments?dentist=<id>`.
   The same assignment list includes extraction and excludes cleaning.
   Neither selection path writes an appointment.

## 7. Check the behavior

| File | Change | What to review |
| --- | --- | --- |
| [`apps/backend/tests/catalogue.integration.test.ts`](../../apps/backend/tests/catalogue.integration.test.ts) | Created | Uses Supertest and disposable MongoDB to verify validation, fallback, public fields, schedules, durations, deactivations and repeatable seeding. |
| [`apps/backend/tests/auth.integration.test.ts`](../../apps/backend/tests/auth.integration.test.ts) | Modified | Initializes the complete model set expected by `createApp()` in the authentication suite. |
| [`apps/backend/tests/browser-server.ts`](../../apps/backend/tests/browser-server.ts) | Modified | Seeds the disposable browser database before starting Express, independently of local development records. |
| [`apps/frontend/e2e/catalogue.spec.ts`](../../apps/frontend/e2e/catalogue.spec.ts) | Created | Exercises both paths, mobile summary and reset, fallback, reload, language switching and an incompatible URL. |
| [`apps/frontend/e2e/auth.spec.ts`](../../apps/frontend/e2e/auth.spec.ts) | Modified | Targets the sign-in link inside the verification page because the header also offers sign-in. |

| Command | Local result |
| --- | --- |
| `pnpm run catalogue:seed` | Completed against the local development database. |
| `pnpm run check` | Formatting, linting, workspace type checks, 15 fast tests in six files and builds passed. |
| `pnpm run test:integration` | 12 tests in three files passed, including three catalogue tests. |
| `PLAYWRIGHT_CHANNEL=chrome pnpm run test:browser` | All four tests passed in Chrome, including Mailpit verification. |
| `git diff --check` | Passed. |

## 8. Review the documentation

| File | Change | Purpose |
| --- | --- | --- |
| [`README.md`](../../README.md) | Modified | Adds the seed command, both examples and verification instructions. |
| [`docs/api.md`](../api.md) | Modified | Documents public query validation, returned fields, units and pairing rules. |
| [`docs/backend-architecture.md`](../backend-architecture.md) | Modified | Explains why the public catalogue combines three collections. |
| [`docs/progress.md`](../progress.md) | Modified | Marks 1.4 complete and identifies availability as the next task. |
| [`docs/walkthroughs/README.md`](README.md) | Modified | Adds this guide to the review order. |
| `docs/walkthroughs/004-clinic-catalogue.md` | Created | Connects the model, public API, selection flow and verification results. |
