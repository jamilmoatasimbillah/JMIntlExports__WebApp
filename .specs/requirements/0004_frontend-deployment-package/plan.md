# Plan

1. Confirm the user's cleaned repository state. Completed: no tracked or untracked changes reported by git status.
2. Add allowlisted ZIP packaging, the standalone hosting entry, and deployment guidance.
3. Generate and inspect the package, run frontend checks, then install/build/start an extracted copy.
4. Record validation and deliver the source ZIP with exact hosting settings.

## Result

All packaging and local verification steps are complete. The final source ZIP contains only the original frontend plus packaging/startup support and deployment notes. No Horizons conversion, alternate frontend, or root runtime was recreated. Existing dependency advisories are documented separately from passing functional checks.

## Hostinger compiler follow-up

1. Confirm installed SWC fallback behavior and Hostinger's official guidance. Completed.
2. Make the standard production build use webpack and let build:hosting delegate to it.
3. Validate lint/types and a forced-WASM production build, regenerate ZIP, and state the required redeploy settings and remaining log uncertainty.

## Configuration-loader follow-up

1. Read the full Hostinger log and installed configuration loader/guides.
2. Replace next.config.ts with equivalent next.config.mjs and update packaging.
3. Simulate native SWC load failure during an ordinary webpack build; check fallback, lint/types/runtime, then inspect/regenerate ZIP.

## Production install follow-up

1. Verify npm omission behavior and Next.js alias-loader requirements. Completed from supplied logs, npm docs, and installed Next.js source.
2. Add include=dev project npm configuration to the archive and update environment/deployment guidance.
3. Extract the new package, run NODE_ENV=production npm install, verify build tools and aliases, and build with native SWC failure simulated.
4. Validate runtime/archive and provide the single extra dashboard variable needed for the current deployment.

## Versioned package completion

1. Read package.json version at packaging time and validate it is safe in a filename.
2. Generate jmintl-frontend-v<version>.zip and update instructions.
3. Verify the filename against the packaged manifest, rerun completion checks, and mark ISSU-4 completed as requested.

## Completion

Versioned packaging is implemented and verified. ISSU-4 is completed at user request; artifact names derive from the existing frontend package version without a manual filename edit.

## Requested three-commit delivery

1. Hostinger build/runtime compatibility: webpack scripts, JavaScript config, build-dependency installation, and standalone startup entry.
2. Versioned source ZIP: packaging command/script, output ignore, public environment example, and the deployment guide needed by the packaged app.
3. Documentation and closure: root/frontend documentation links, central issue tracker, lifecycle files, and generated issue/PR descriptions.

Generate issue.md and pull-request.md before creating the commits. Do not push or create remote issues/PRs as part of this local commit request.

The compatibility and packaging commits are f1ce9de and 960f062. The final documentation commit contains the generated descriptions and completed issue tracker.
