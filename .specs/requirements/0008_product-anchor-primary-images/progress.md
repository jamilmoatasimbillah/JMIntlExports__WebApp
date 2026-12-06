# Progress

- Reviewed current catalogue automation, MySQL storage, image attachment API and checkout mapping.
- Confirmed categories are local and existing variant links must be preserved.
- Confirmed official image attachment API accepts is_thumbnail=true, including when changing the primary picture.
- Created approved ISSU-8 requirements before implementation.

## Deferred

Production migration/deployment and live backfill; category changes; SKU-linking policy changes; deletion of old remote image attachments.

- Added forward migration 0014 with dedicated anchor and image receipts, preserving historical external image operations.
- Implemented anchor provisioning with zero-stock draft verification and parallel image synchronization across every mapped target.
- Added admin anchor identity and primary-picture guidance; protected anchors against accidental SKU adoption or external editor writes.

- MySQL regression checks passed: upgrade preserves uncertain/deleted-image receipts and ambiguous historical primary selections; creation is idempotent, confirmed setup resumes, store changes are blocked, five variants plus anchor update concurrently, switching pictures back works, and one target failure preserves five successes without blind retry.
- Existing full catalogue/order/checkout workflow passed with anchor-aware image and creation counts. Default tests: 43 passed / 11 optional DB suites skipped; UI tests: 14 passed. Lint, types and production build passed before final admin-label follow-up.

## Final validation

- Migration 0014 and anchor/parallel-picture suite: 8 checks passed on disposable MySQL 8.4 and MariaDB 11.8, including legacy ambiguous-primary receipts and permanent test-mode markers.
- Existing complete catalogue/inventory/order/checkout regression passed on disposable MySQL; existing environment/upgrade suite passed (5 checks).
- Default suite: 43 passed, 11 optional database suites skipped; UI suite: 14 passed.
- Final application lint, type check, production build and git diff --check passed. A subsequent test-only update includes migration 0014 in the existing environment upgrade's expected sequence; that suite then passed in full.
- Added Hostinger-list anchor labels and owner links, and anchor provisioning after adoption. Categories and existing variant mapping/policy behavior are preserved.
- No production migration, deployment, provider product writes or bulk backfill performed. Apply migration 0014 and deploy together; existing products get anchors on their next save/synchronization.
- Provider limitation: selecting an existing picture as primary attaches a new remote copy. Old remote image deletion and clearing nonempty descriptions remain provider/manual limitations documented in the admin wiki.

- Final adoption review keeps the existing external SKU baseline untouched: adoption provisions only the anchor, and records an anchor warning without replaying SKU synchronization. Temporary MySQL/MariaDB test containers were removed after checks.

## Hosted test-mode investigation

- User reports a new hosted product without the test prefix and supplies its admin URL. Signed in and inspected it without saving or synchronizing.
- Hosted editor displays Akhrot without test banner/markers and uses the older editor copy without anchor controls. The corresponding database record is production-owned (is_test=0).
- Local runtime has no APP_ENV override and returns the test-mode banner. Migrations 0013 and 0014 are applied in the configured database. Its development container has current mounted source but older image metadata; that metadata alone does not establish hosted version.
- Archived v0.0.4 and v0.0.5_1 lack the APP_ENV implementation. Existing v0.0.5 includes APP_ENV but lacks anchor changes. There was no v0.0.6 archive before this follow-up.
- Awaiting the hosting deployment method to identify the actual source/runtime configuration serving the public domain. No provider product mutations or record reclassification performed.

- User identifies deployment as Docker container jmintl-frontend. Effective Compose configuration selects the development target and has APP_ENV unset, which should select test mode.
- Regenerated and verified v0.0.6 source archive against current files, including default-test logic and migrations 0013/0014, excluding private environments.
- Server-side prefix regression passed (3 checks; 2 optional DB suites skipped). Rebuilding/recreating only frontend to load current copied configuration/dependencies and clear the prior runtime; database service and records remain untouched.

- User confirms the public app runs on another server. The Docker container accessible from this workspace is local development only: rebuilt it to v0.0.6, verified unset APP_ENV selects test mode, HTTP 200 and TEST APP banner, and healthy MySQL/Hostinger startup probes. This did not update the remote server.
- Direct comparison confirms local proxy serves the test banner while the public domain does not; public login response is no-store, so no browser-cache-only fix is assumed. Hosted new-product page also lacks current anchor copy and test markers.
- Current source and mocked provider regression enforce [TEST] names and TEST- SKUs. Remote application code/version and effective process environment still need inspection before declaring the hosted cause resolved.
- User requests continuation. Requested the remote server SSH address/saved alias and project directory. App-admin credentials do not grant Docker/SSH access; no matching saved SSH target for this deployment was identified. No remote deployment or product write performed.

## Local form report

- User confirms the local new-product URL when asked where the marker is missing.
- Local root shows TEST APP with APP_ENV unset. Authenticated local page intermittently fails before rendering the form: remote MySQL ETIMEDOUT/ENETUNREACH aggregates cause Next development serialization to throw object-null-not-iterable and terminate streamed responses. Independent read-only product/category calls succeed, confirming intermittent connectivity rather than a missing schema.
- Implementing a narrow aggregate-error normalization so existing error boundaries can render; no change to auth/session code, endpoint settings, prefix policy or product ownership.

- User clarified they were likely checking the wrong URL. Authenticated local new-product form was then verified at http://localhost:7880/admin/products/new: TEST APP banner, current anchor editor copy and permanent [TEST] marker beside Product name are visibly present. No new product/provider fixture was created.
- Added narrow normalization of aggregate MySQL connection failures to plain errors without nested socket/connection details; preserved ordinary database errors and allowlisted network codes. Added a mocked pool regression.
- Validation passed: lint, types, production build, 44 default tests (11 optional database suites skipped), 14 UI tests, and git diff --check. Restarted only the local frontend and verified the form loads afterward. Remote server deployment remains user-managed.

## Image policy refinement

- User requests full gallery on the default anchor, main image only on packaged variants, and replacement on main-image changes; supplies local [TEST] Akhrot product 25706e38-41cb-4f0b-b292-15c0c1cd60ea for validation.
- Read-only provider inspection: local gallery has two images; anchor currently reports no images; both mapped variant products report three images each. No writes performed during inspection.
- Checked official Hostinger endpoint index and SDK models: attach-image supports thumbnail selection; product/variant updates do not expose media replacement and no image-delete endpoint is documented. Do not emulate replacement by deleting/recreating checkout products or by appending another image.

- Found the reason the supplied anchor had no images: Hostinger returns a product summary with no description field. Anchor verification treated this omitted optional field as an empty description and blocked setup, even though title/draft/zero-stock/SKU were correct. Aligned verification with the existing variant logic: validate the description when returned, otherwise retain the successful update acknowledgement. Added a regression for omitted provider descriptions.
- New image-policy regressions passed on disposable MySQL, including full-gallery anchor, main-only variants, no duplicate append, manual-cleanup continuation, legacy multi-image detection and stable checkout mappings. Existing full catalogue workflow passed with updated counts.

### Image-policy validation results

- Supplied [TEST] Akhrot product synchronized after the optional-description verification fix: anchor setup is complete and its remote gallery now contains exactly the two local images, while remaining a draft.
- Both existing variant products retain three legacy images; synchronization reports explicit Store Manager cleanup requirements and uploads no additional variant images. Product/variant IDs and SKU strings were compared before/after and are unchanged. No checkout/order/payment or product deletion/recreation performed.
- New/empty variant galleries receive only the main image; confirmed by mocked-provider MySQL regressions with actual database receipts. Legacy extras and main-image changes are blocked from duplicate append; manually emptied galleries can resume with one verified primary image.
- Validation passed: 10 dedicated MySQL checks, existing full catalogue/inventory/order/checkout regression, 44 default tests (11 optional database suites skipped), 14 UI tests, lint, type check, production build and git diff --check.
- Fully automatic replacement/removal remains unimplemented and provider-blocked. The API only exposes image attachment/thumbnail selection. Existing variants need image cleanup in Store Manager before the app can initialize their current main image. Current default-anchor thumbnail is not reordered by reattaching existing images.

## SKU length correction

- User reports Hostinger rejects edits to the generated TEST-ANCHOR-UUID because its editor allows at most 30 characters. The current helper produces 48 characters and shared validation incorrectly permits 100.
- Correct generation and new writes without changing SKU checkout identities, shortening existing business SKUs or changing applied migrations.

- Implemented compact AN- anchor SKUs by encoding all 128 product-UUID bits in 22 URL-safe characters: 25 characters in production, 30 with TEST-. Existing anchors are corrected on synchronization using their same product/default-variant IDs.
- Centralized the 30-character limit across local SKU schemas, provider writes and environment-prefix validation. UI reserves the five TEST- characters and validates the effective SKU. Existing business SKUs and applied migrations are not rewritten.
- Corrected generated fallback SKUs for unassigned legacy publication variants with long provider IDs; existing user-supplied SKUs are never truncated.
- Initial validation: 46 default tests passed (11 optional database suites skipped), 14 UI tests passed, lint/types/build passed, and 11 dedicated MySQL anchor/gallery regressions passed including safe shortening of an existing anchor.

- Corrected the user-supplied [TEST] Akhrot anchor in place. Provider readback confirms TEST-AN-JXBuOEHLTwuykhXAwc1g6g, exactly 30 characters, unchanged product/default-variant IDs, draft status and both images.
- Existing test/production ownership and legacy-publication database regressions passed (5 checks), including a 30-character generated fallback for a long unassigned provider variant ID. Final UI assertions verify 25/30-character input limits. Lint, types and production build passed; git diff --check passed.

## Issue closure — 2026-12-07

- User explicitly requested ISSU-8 be marked completed and requested issue and PR description files.
- Updated the infrastructure tracker, specification, requirements, plan and task list to reflect closure without representing deferred work as implemented.
- Created issue.md and pull-request.md for the final scope: anchors, gallery split, 30-character SKU limits and local test-mode/runtime fixes, with validation and provider/release limitations.
- Automatic image replacement remains provider-blocked; legacy variant-image cleanup requires Store Manager. Public-server deployment and verification remain user-managed. No remote issue/PR operation, deployment, new application test or product mutation was performed for this documentation-only closure.
