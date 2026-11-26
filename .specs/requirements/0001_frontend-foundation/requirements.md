# Requirements

- R1: Track ISSU-1 and its five lifecycle files under the infrastructure repository's `.specs/`.
- R2: Provide `apps/frontend/` with the reference LMS core versions of Next.js and React, App Router, TypeScript strict mode, Tailwind CSS 4, ESLint, and `@/*` mapped to `src/*`.
- R3: Preserve thin route shells, separate feature components, `shared/api/` for future BaseApi providers, and the `shared/ui/atoms`, `molecules`, `organisms`, `hooks`, and `lib` hierarchy. Add route `useLogic.ts` only when there is state or an effect to orchestrate.
- R4: Render `/` with JM International Exports branding without requiring a backend, network fetch, host configuration, authentication, or external fonts.
- R5: Provide a locked npm install, development server, production build/start, lint, and type-check commands.
- R6: Docker development and production targets must listen on port 3000 and be compatible with the existing Nginx frontend route. Production runs as a non-root user using standalone output.
- R7: Both Compose modes resolve frontend build contexts and bind mounts to the same `apps/frontend/` directory. A frontend-only startup command starts Nginx and frontend without requiring database or messaging services.
- R8: Document setup, verification, architecture, issue ownership, and the deferred Hostinger integration. Do not add backend services, ecommerce API requests, or browser-visible credentials.
