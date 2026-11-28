# Frontend architecture

The frontend follows the Codeken LMS layering: App Router route entries and views delegate to domain components in `src/features/`; cross-feature modules live in `src/shared/`. Internal imports use `@/`. Server Components own server data access; interactive forms and state use client components and co-located `useLogic.ts`.

Shared UI follows the `atoms`, `molecules`, `organisms`, `hooks`, and `lib` hierarchy. HTTP providers extend the implemented BaseApi in `shared/api/`; axios requests stay within BaseApi. Forms use react-hook-form and Zod; state uses React state and Context.

## Implemented application

- `(public)/` serves the live Hostinger catalogue, local category filters, and checkout return pages. Hosted checkout collects delivery and payment details; a success return does not verify payment.
- `/admin/login` provides application email/password login. `admin/(protected)/` owns products, creation/editing, pricing/stock, and category routes. Server-side session checks and authorization on every action protect management data.
- `shared/auth/` owns password hashing and opaque database-backed sessions. Do not copy LMS JWT/sessionStorage or organization-routing patterns.
- `shared/database/` owns the PostgreSQL pool, local categories, and migration manager. Numbered SQL files live in `migrations/`; operator commands live in `scripts/`.
- Hostinger owns product metadata, prices, and basic stock. PostgreSQL owns admin accounts/sessions, local categories/assignments, private product drafts/picture bytes, and publication receipts. Drafts are created locally; Hostinger creation occurs only on explicit publication. No separate backend service or local order/payment/stock synchronization is implemented.

Private credentials remain server-only and never use `NEXT_PUBLIC_*` names. Unfiltered shopping and checkout can run without the admin database; missing category storage produces a recoverable category warning. Admin access needs the database and an operator-provisioned account.

See [storefront behavior](../storefront/README.md), [connection settings](../integrations/README.md), [admin management](../admin/README.md), [migration management](../migrations/README.md), and [deployment setup](../deployment/README.md).

## Verification

Run `npm ci`, `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build`. Database test suites require explicitly opted-in disposable databases as documented in the admin guide. The build includes public assets and styles in standalone output; `npm start` uses the standalone server via `server.cjs`. Docker development uses `npm run dev`. Set `PORT` to change the production listener. Refer to the root README for Compose startup and exact admin origins.
