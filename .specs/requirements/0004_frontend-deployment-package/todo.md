# Todo

- [x] Verify cleaned repository and define packaging requirements.
- [x] Add source ZIP command, hosting entry point, and instructions.
- [x] Generate and inspect package.
- [x] Validate lint/types/build and an extracted package's runtime/assets.
- [x] Complete tracking and deliver the ZIP.

## Outside the completed packaging scope

- Review/update the existing Next.js dependency advisories before public deployment.
- Upload ZIP to compatible Node.js hosting, configure public channel/HTTPS return URL, and verify a preview before connecting the live domain.

## Hostinger compiler follow-up

- [x] Inspect installed compiler and official Hostinger guidance.
- [x] Make default build use webpack.
- [x] Validate lint/types and production WASM fallback.
- [x] Regenerate/verify ZIP and document redeployment.

## Configuration-loader follow-up

- [x] Convert configuration to .mjs and update ZIP allowlist.
- [x] Verify normal build fallback with native binding failure simulated.
- [x] Verify lint/types/runtime and final ZIP.

## Production install follow-up

- [x] Add and package public npm include=dev configuration.
- [x] Validate clean production-mode install and native-failure fallback build.
- [x] Check runtime/archive and document dashboard variable.

## Versioned package completion

- [x] Derive ZIP filename from package.json version and update docs.
- [x] Verify archive and completion checks.
- [x] Mark ISSU-4 completed at user request.

## Requested commit delivery

- [x] Generate issue.md and pull-request.md before committing.
- [x] Define three coherent commit groups covering compatibility, packaging, and documentation/closure.

- [x] Review and stage the final documentation/closure group for the third commit.
