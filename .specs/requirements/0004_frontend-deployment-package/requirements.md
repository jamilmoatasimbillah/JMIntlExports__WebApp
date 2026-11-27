# Requirements

- R1: Keep the existing Next.js storefront and infrastructure; no alternate frontend or root workspace.
- R2: Generate a source ZIP with package.json and its lockfile directly at archive root, using only explicit frontend build/runtime inputs.
- R3: Exclude private environment files, dependencies, caches/build outputs, infrastructure, database data, and symlinks.
- R4: Provide a server entry file that runs the existing standalone build, binds externally, and honors the host's PORT.
- R5: Provide a compatible production build command and public channel/return URL example without private credentials.
- R6: Document upload settings and distinguish packaging from publishing. Keep tracking in infrastructure ISSU-4.
- R7: Validate lint, types, production build, archive/source equality, and build/start/assets from an extracted package. Run git diff --check.

- R8: Use webpack for both default and hosting production builds, following Hostinger's documented glibc/Turbopack restriction. Test the stock WASM fallback without shipping internal test flags or altering the server's system libraries.

- R9: Use next.config.mjs with identical standalone output settings to bypass TypeScript configuration transpilation on the Hostinger fallback path. The ZIP must contain only the active configuration. Validate a native-binding load failure simulation without shipping test instrumentation.

- R10: Include build/development dependencies even when npm install runs with NODE_ENV=production. Package a public .npmrc setting and document NPM_CONFIG_INCLUDE=dev. Test a clean production-mode install followed by the ordinary build, preserving tsconfig aliases rather than rewriting imports.

- R11: Include the current frontend package.json version in the output filename as jmintl-frontend-v<version>.zip, without manually bumping the version. Update package instructions and close ISSU-4 after verification at the user's request.
