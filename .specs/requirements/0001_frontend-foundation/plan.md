# Plan

1. Record infra-level tracking and adapt the LMS frontend rules for the single JM International Exports application.
2. Create the frontend manifest, npm lockfile, strict TypeScript/ESLint/Tailwind configuration, thin public route, and minimal feature view. Keep future integration folders empty rather than introducing speculative API contracts.
3. Add development and standalone production Docker stages, align Compose paths, and document frontend-only startup through Nginx.
4. Install dependencies; run lint, type checks, production build, HTTP smoke checks, and Compose configuration checks for both modes. Record any unavailable Docker runtime checks.

## Key decisions

Use `apps/frontend/` inside infra so source, rules, and issue tracking remain reviewable in one repository. Match the LMS's core framework dependencies; omit domain-specific KaTeX. Do not copy LMS secrets, product modules, auth, or multi-app hostname mappings. Use npm and one committed lockfile. Leave Postgres/RabbitMQ/pgAdmin configuration available for later use.
