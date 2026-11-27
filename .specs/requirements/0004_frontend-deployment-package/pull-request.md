# ISSU-4: Package the storefront for Hostinger Node.js deployment

The infrastructure repository previously had no frontend-only upload artifact. This change produces a versioned source ZIP for the existing storefront and addresses the build/configuration failures reported during Hostinger deployment. The storefront's business behavior and existing infrastructure services are unchanged.

## Changes

- Add an allowlisted packaging command that produces jmintl-frontend-v<package.json.version>.zip with package.json at its root, excluding private environments, dependencies, caches, infrastructure/data, and symlinks.
- Default production builds to webpack, preserve standalone asset preparation, and use an equivalent next.config.mjs to bypass the failing TypeScript config conversion on older-glibc hosts using WASM fallback.
- Include TypeScript/Tailwind build tools during production-mode npm installs via public .npmrc include=dev and document the NPM_CONFIG_INCLUDE=dev environment override.
- Start standalone output through server.cjs, binding externally and retaining the hosting provider's PORT.
- Add public environment examples, deployment instructions, and centralized ISSU-4 requirements/closure records.

## Validation

From apps/frontend:

```sh
npm run lint
npm run typecheck
npm run build
npm run package:deploy
```

All passed, along with git diff --check. Verified ZIP integrity, filename/manifest version agreement, exact source contents, and excluded private/generated paths. Tested a fresh extracted package with NODE_ENV=production npm install; TypeScript and Tailwind were installed and Next.js loaded the @/* aliases. Production compilation also passed with native SWC load failures simulated, exercising the normal automatic WASM fallback. Standalone startup, checkout return pages, and linked CSS/JavaScript passed local HTTP checks.

## Limits

No live Hostinger deployment, DNS change, order, or payment was performed by the agent. Local catalogue rechecks received upstream HTTP 403/404, so live commerce acceptance requires verification in the deployed environment. Existing Next.js dependency advisories are documented and remain outside this packaging change; package versions are unchanged.

ISSU-4 was marked completed at the user's request on 2026-11-27.
