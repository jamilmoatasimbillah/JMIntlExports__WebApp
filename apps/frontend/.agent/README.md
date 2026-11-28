# Frontend guide index

Use the shared [frontend guide](../../../.agent/frontend/README.md) with these project-specific mappings, adapted from the Codeken LMS frontend:

- Tracking: `../../../.specs/index.md` is the only issue tracker. The initial frontend foundation is ISSU-1.
- Structure: `src/app/` owns routes; public routes use `(public)`. Admin login lives at `admin/login`; protected admin routes live in `admin/(protected)` with server session checks. Route shells delegate rendering to `view.tsx`; introduce `useLogic.ts` only for real state/effects.
- Features: domain-specific components and behavior live in `src/features/<domain>/`. Features do not depend on other features.
- Shared: reusable composites belong in `shared/components/`, generic hooks in `shared/hooks/`, and API clients/DTOs in `shared/api/`. Shared UI uses `atoms/`, `molecules/`, `organisms/`, `hooks/`, and `lib/`; do not flatten it to match shared-guide examples.
- State: React state and Context only. Cancel or ignore stale requests and clean up browser resources in interactive data flows.
- HTTP: domain providers extend `BaseApi` in `shared/api/_base.api.ts`. Do not issue HTTP requests in views or call axios outside BaseApi. BaseApi and public/private Hostinger providers are implemented. Application authentication uses opaque HttpOnly-cookie sessions with PostgreSQL storage; authorize every management action on the server. Do not copy LMS token, organization, or retry assumptions.
- Database: use `shared/database/` and numbered SQL files in `migrations/`. Use the migration manager for schema changes; keep applied scripts unchanged.
- Forms: use react-hook-form with Zod and the shared UI.
- Documentation: durable guidance lives in `wiki/`; lifecycle documents live at infra level.
- Validation: run lint, type checks, production build, and `git diff --check`; report any unavailable runtime checks honestly.
