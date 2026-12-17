# DentCore

## Project overview

DentCore is a full-stack dental clinic appointment
booking application.

## Technology stack

- Node.js, Express.js and TypeScript
- MongoDB and Mongoose
- React and Vite
- SCSS and CSS Modules
- Docker Compose
- AWS for future deployment

## Architecture

- Monorepo with separate frontend and backend directories.
- Modular monolith backend.
- RESTful API.
- Feature-based frontend architecture.

## Development guidelines

- Use strict TypeScript.
- Avoid unnecessary abstractions and overengineering.
- Keep controllers thin.
- Separate business logic from HTTP handling.
- Use `<feature>.routes.ts` for route and middleware registration and
  `<feature>.controller.ts` for request parsing and HTTP responses. Put all
  backend services in `modules/<feature>/services/*.service.ts`.
- Group related stateless functions into a PascalCase service object. Define
  its public API explicitly at the bottom of the file and use `export default`.
  Keep private helpers at module scope. Inject runtime dependencies through a
  factory when needed, without storing them in module-level state.
- Prefer named function declarations and meaningful intermediate variables
  when they improve readability.
- Put reusable backend constants in `apps/backend/src/common/constants/` and
  feature-specific ones in `modules/<feature>/<feature>.constants.ts`. Group
  related values into descriptive objects with `UPPER_SNAKE_CASE` properties
  and `as const`. Include units where useful, for example `TimeConstants.DAY_MS`.
  Extract meaningful magic numbers and repeated strings. Leave obvious values
  inline and keep environment settings and secrets separate.
- Name middleware files `*.middleware.ts`. Put reusable middleware in
  `apps/backend/src/common/middleware/` and feature-specific middleware in
  `apps/backend/src/modules/<feature>/middleware/`.
- Validate incoming request data.
- Share HTTP contracts in `packages/contracts`. Infer request DTOs from
  Zod schemas and validate requests in the backend. Define response DTOs
  as TypeScript interfaces and map public fields explicitly. Keep database
  models, internal credentials and UI translations out of the contracts.
- Put each DTO in its own `*.dto.ts` file under
  `packages/contracts/src/<feature>/dto/`. Keep a request's Zod schema and
  inferred type together. Use `common/dto/` for cross-feature envelopes.
- Use `common/errors/api.error.ts` for expected API failures and
  `common/middleware/error-handler.middleware.ts` for global error handling.
- Use consistent naming conventions.
- In the backend, prefer explicit property access over long destructuring lists.
  When mapping a response, keep the source object named and list public fields
  directly (for example, `firstName: user.firstName`). Use short destructuring
  when it improves readability.
- Write code and documentation in English.
- Never commit secrets or credentials.
- Add tests for critical business logic.

## AI collaboration guidelines

- Explain important architectural decisions.
- Work incrementally on small, well-defined tasks.
- Do not implement unrelated functionality.
- Ask before introducing major dependencies.
- Do not commit or push changes without approval.
- Run relevant tests and type checks after changes.
- Refer to the documentation in the docs directory.

## Project goals

This project is intended for educational and portfolio
purposes. Prioritize readability, maintainability and
understanding over unnecessary complexity.

## Implementation Walkthrough

After completing a milestone or a significant feature, provide a structured implementation walkthrough.

The purpose of the walkthrough is to help me understand the implementation and learn from the code, rather than simply receive a working solution.

Follow these guidelines:

- Group created, modified, and deleted files into logical implementation stages.
- Present the stages in a logical implementation and dependency order, rather than alphabetical order or raw file modification order.
- Include the exact relative path of every relevant changed file.
- Indicate whether each file was created, modified, or deleted.
- Briefly explain what was implemented in each file, why the change was necessary, and how it relates to the previous stages.
- Highlight important architectural decisions, design patterns, and newly introduced technologies.
- Explain how the individual components work together.
- Include tests and explain what functionality they verify.
- List the commands used to verify the implementation and their actual results.

The walkthrough should serve as an ordered code review guide that I can follow independently, file by file.

Avoid generic summaries that only describe completed features without referencing the implementation.

Keep explanations concise but educational. Focus on the reasoning behind the implementation rather than repeating the source code.

Do not provide a full walkthrough for minor fixes or trivial changes.

### Execution Flow

For significant features, include at least one representative execution flow showing how the implemented components interact.

For backend features, trace the request from the API endpoint through middleware, controllers, services, and database operations to the response.

For frontend features, trace the interaction from the user action through components, hooks, API clients, and state updates.

Reference the relevant file names and function names so I can follow the execution flow directly in the source code.

Save each milestone implementation walkthrough as a separate Markdown file in `docs/walkthroughs/`.

Use sequential numbering and descriptive file names.

Update the existing walkthrough if the corresponding milestone is extended or corrected. Do not create duplicate walkthroughs.

Also provide a concise summary in the conversation with a reference to the generated walkthrough file.
