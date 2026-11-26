# ISSU-1: Add the Next.js frontend foundation

Adds the JM International Exports frontend under `apps/frontend/`, using the Codeken LMS core stack and feature/shared conventions. Aligns Compose build contexts and source mounts, routes Nginx to the frontend service alias, and provides standalone production output and development/production Docker stages.

Centralizes requirement tracking under the infrastructure repository's `.specs/`, records project-specific rule overrides, and documents setup and future integration boundaries. No backend or Hostinger API integration is included.

## Validation

- ESLint and strict TypeScript checks passed.
- Production build passed.
- Standalone HTTP checks passed for the home page, metadata, seven CSS/JS assets, and missing-route 404.
- Both Compose modes resolved with verified build contexts, source mounts, and frontend-only dependencies.
- `git diff --check` passed.

## Limitation

Docker image builds and container/proxy runtime checks remain unverified because the Docker daemon was stopped. The user authorized closing ISSU-1 for now with this follow-up deferred.
