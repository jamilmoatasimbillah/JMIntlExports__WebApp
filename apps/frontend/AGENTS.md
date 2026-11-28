# Frontend rules

Read `../../AGENTS.md`, the shared frontend guide at `../../.agent/frontend/README.md`, and `.agent/README.md` before changes. The project-specific mappings take precedence over shared examples. Requirements are tracked exclusively in `../../.specs/`; do not create a frontend `.specs/` directory.

## Next.js

Read the applicable installed guides in `node_modules/next/dist/docs/` before writing framework code. The manifest and installed package are authoritative for framework versions; the shared stack table may be stale.

## Code conventions

Use `@/` for internal imports. Keep route entries thin, UI in feature components, and orchestration in co-located `useLogic.ts` when state or effects are needed. Use React state/Context, react-hook-form and Zod, and the LMS shared UI hierarchy. Do not add Zustand. Use readable multiline JSX and blank lines between logical blocks. Do not append Co-Authored-By trailers.

## Product scope

This is the single JM International Exports frontend. It includes Hostinger catalogue/checkout, application-owned admin authentication, product/pricing/stock management, local categories, and a PostgreSQL migration manager. Use existing server-only providers and sessions; do not copy LMS auth or organization/hostname routing. No separate backend service is implemented. Never expose private integration credentials through `NEXT_PUBLIC_*` variables.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
