# ISSU-4: Frontend deployment package

## Outcome

Package the existing apps/frontend Next.js storefront for compatible Node.js hosting. The user has cleaned the earlier Horizons conversion/runtime work and requested focusing on the initial frontend packaging approach.

## Scope

Add a repeatable frontend-only source ZIP, hosting startup entry point, optional hosting build command, public configuration example, and concise upload instructions. Keep existing business source and infrastructure unchanged. Do not recreate Bun/PocketBase or a second frontend. No live deployment or DNS changes. A source ZIP for Node.js hosting is not a Horizons framework conversion.

## Hostinger compatibility follow-up

The uploaded app fails on a Hostinger build host whose glibc cannot load Next.js native SWC (GLIBC_2.29 missing). Make the default npm build use the existing webpack hosting path so automatic build detection cannot select Turbopack. Validate the WebAssembly compiler fallback locally and regenerate the ZIP. Do not change system libraries or downgrade the application framework speculatively.

## TypeScript configuration follow-up

The full Hostinger log confirms webpack and WASM fallback are selected, but loading next.config.ts fails with an ERR_MODULE_NOT_FOUND for a generated temporary config import. Convert the equivalent standalone configuration to supported next.config.mjs, update ZIP inputs, and validate the normal native-load-failure fallback path rather than only the earlier forced-WASM test.

## Production installation follow-up

The Hostinger install shrank to 72 packages after NODE_ENV=production was applied during installation; TypeScript and Tailwind build dependencies were omitted. Next.js then ignores tsconfig aliases before webpack compilation. Include development dependencies explicitly through a public project .npmrc and the documented NPM_CONFIG_INCLUDE=dev dashboard setting. Validate a clean npm install/build with production mode and simulated native SWC failure together.

## Status

Completed on 2026-11-27 at the user's request, after adding the package version to the output ZIP filename. The current artifact is jmintl-frontend-v0.1.0.zip. Lint, types, production build, package/source/version checks, and whitespace validation pass. Live hosting changes and dependency-security remediation remain outside this completed packaging issue.
