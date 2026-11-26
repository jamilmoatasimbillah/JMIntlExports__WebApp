# JM International Exports project rules

## Scope and precedence

This repository owns infrastructure and the frontend at `apps/frontend/`. Read `.agent/frontend/README.md` and the applicable topic guides before frontend changes, then `apps/frontend/AGENTS.md` for project-specific mappings. Explicit user instructions and the local mappings override shared-guide examples.

## Requirement tracking

The user requires one issue tracker at the infrastructure level. All requirements live in this repository's `.specs/`, including frontend work; do not create app-local trackers. Use `.specs/index.md` and `.specs/requirements/NNNN_requirement-slug/`. Before implementation, populate `spec.md` and `requirements.md`, and keep `plan.md`, `progress.md`, and `todo.md` current. Ask for an issue number only if it has not been supplied. The initial setup is ISSU-1.

## Scope boundaries

There is one frontend application: JM International Exports. The reference LMS app names, authentication, organization selection, and host routing are not product requirements here. Do not add a backend or Hostinger integration until requested. Preserve existing infrastructure services unless a requirement calls for changing them.

## Conventions

Use the LMS frontend's App Router, strict TypeScript, Tailwind CSS 4, `@/` imports, thin route shells, feature modules, and shared UI hierarchy. Use React state and Context; do not add Zustand. Use react-hook-form and Zod for forms and BaseApi-based domain providers for future HTTP work. Keep JSX multiline and separate logical blocks with blank lines. Read relevant installed Next.js guides before framework changes. Validate lint, types, production build, and `git diff --check` before completion. Commit subjects use `ISSU-<number>`; never add a Co-Authored-By trailer.
