# Frontend rules

Read `../../AGENTS.md`, the shared frontend guide at `../../.agent/frontend/README.md`, and `.agent/README.md` before changes. The project-specific mappings take precedence over shared examples. Requirements are tracked exclusively in `../../.specs/`; do not create a frontend `.specs/` directory.

## Next.js

Read the applicable installed guides in `node_modules/next/dist/docs/` before writing framework code. The manifest and installed package are authoritative for framework versions; the shared stack table may be stale.

## Code conventions

Use `@/` for internal imports. Keep route entries thin, UI in feature components, and orchestration in co-located `useLogic.ts` when state or effects are needed. Use React state/Context, react-hook-form and Zod, and the LMS shared UI hierarchy. Do not add Zustand. Use readable multiline JSX and blank lines between logical blocks. Do not append Co-Authored-By trailers.

## Product scope

This is the single JM International Exports frontend. It currently needs no backend, API calls, auth, or hostname-based app selection. Future Hostinger integration requires a separate requirement. Never expose private integration credentials through `NEXT_PUBLIC_*` variables.
