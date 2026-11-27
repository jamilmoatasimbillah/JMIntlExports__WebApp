# ISSU-4: Frontend deployment package

## Problem

The infrastructure repository was not directly uploadable as a standalone Next.js application. Hostinger builds also exposed native SWC/glibc compatibility, TypeScript configuration loading, and omitted build dependencies when NODE_ENV=production was set.

## Delivered

- Added npm run package:deploy to generate frontend-only jmintl-frontend-v<version>.zip archives using package.json.version.
- Package explicit source/build inputs with package.json at archive root; exclude private environments, dependencies, build caches, infrastructure/data, and symlinks.
- Use webpack for production builds and next.config.mjs to avoid TypeScript configuration transpilation on the WASM fallback path.
- Include development/build tools through public .npmrc include=dev; document NPM_CONFIG_INCLUDE=dev for Hostinger production-mode installs.
- Add server.cjs to bind externally, honor the provider PORT, and run standalone output with prepared public assets/styles.
- Document public store configuration, upload settings, and preview checks without changing storefront business code or existing infrastructure.

## Validation

Lint, type checking, production build, archive integrity/source/version checks, and git diff --check passed. An extracted ZIP installed and built with NODE_ENV=production. Native SWC load failures were simulated to exercise automatic WASM fallback during the build. Standalone startup, return pages, and compiled assets passed local HTTP checks. Versioned artifact: jmintl-frontend-v0.1.0.zip.

## Closure

Completed at the user's request on 2026-11-27. Live hosting/DNS operations and payment verification were not performed by the agent. Local public catalogue rechecks received HTTP 403/404 responses, so live commerce acceptance was not established by those rechecks. Existing Next.js dependency advisories remain a separate follow-up; dependency versions were preserved.
