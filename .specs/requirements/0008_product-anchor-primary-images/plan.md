# Plan

1. Add a forward-only migration for anchor receipts, generic remote gallery receipts and per-target primary-picture state; preserve legacy image receipts.
2. Add anchor provisioning/synchronization and parallel image synchronization under the existing store lock. Integrate these with local catalogue automation.
3. Expose anchor status and update admin guidance without changing categories or variant mappings.
4. Add regression coverage for idempotent/uncertain anchor provisioning, all-variant parallel updates and partial failures. Run required checks.

Hostinger API evidence: official hostinger/api-php-sdk docs for physical creation, product updates and UploadProductImageRequest. Creation requires a positive price and initially publishes; immediately set anchor draft and tracked zero stock. Image attachment with is_thumbnail=true changes the primary image; attachment can leave previous copies in the remote gallery because no image-delete endpoint is documented.

## Delivered

- Migration: `apps/frontend/migrations/0014_product_anchors.sql`.
- Services: `catalogue-anchor.ts`, `catalogue-gallery-sync.ts`, and existing catalogue automation integration.
- Admin: anchor status, Hostinger-list labels/owner links, safe anchor ownership/adoption guards and updated picture guidance.
- Validation: dedicated `product-anchor.test.ts`, updated full catalogue regression and environment-upgrade sequence; admin wiki updated.
- All implementation steps complete. Production release remains separate.

## Hosted test-mode follow-up

Compare the hosted editor/banner with local runtime and deployment archives; regenerate and inspect the version 0.0.6 source ZIP. Recheck server-side test-prefix behavior using mocked provider calls. Establish the actual hosting deployment method before attempting release; preserve existing products and environment ownership.

## Local form verification

Normalize aggregate MySQL connection failures at the pool boundary, cover the rejected error shape with a mocked pool regression, and retry the authenticated local new-product page. Confirm the visible permanent [TEST] marker beside the name field. Do not reclassify existing records or change database endpoints.

## Image policy refinement

Separate anchor gallery copying from variant single-image initialization. Inspect remote media before variant writes; reuse verified unchanged single images and refuse to append when replacement or legacy cleanup is needed. Allow initialization after the remote gallery has been emptied manually, retaining receipts and stable checkout mappings. Add regression coverage for anchor-only secondary images, concurrent empty-variant initialization, blocked duplicate append and manual-cleanup continuation. Validate the supplied test product and report the provider limitation honestly.

## SKU length correction

Add a compact UUID-based anchor SKU helper. Centralize the 30-character limit in shared validation and UI input limits, reserving five characters in test mode. Bound generated unassigned legacy-draft fallback SKUs as well. Test boundary lengths, stable anchor generation and safe correction of existing anchor SKUs, then validate the supplied test anchor in place.

## Closure

Completed at user request on 2026-12-07. Delivered implementation and validation are recorded in issue.md and pull-request.md. Automatic image replacement remains provider-blocked; remote deployment/verification is user-managed. No further implementation is planned under this closed issue.
