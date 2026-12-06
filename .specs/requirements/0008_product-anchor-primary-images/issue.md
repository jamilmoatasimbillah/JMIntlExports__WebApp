# ISSU-8: Hostinger product anchors, image ownership and bounded SKUs

Status: Completed at user request on 2026-12-07, with the provider and release limitations below.

## Problem and outcome

The local catalogue grouped packaged variants, but each external checkout product received the entire gallery and the main product had no dedicated Hostinger anchor. Generated anchor SKUs also exceeded the 30-character limit enforced by Hostinger's editor.

Each local product now gets a dedicated physical-product anchor holding shared details and the full gallery. It stays a draft with tracked zero stock. Packaged variants keep their existing checkout mappings and receive only the main image when their remote gallery is empty. Existing images that require replacement or cleanup produce an explicit warning instead of another appended image.

Anchor SKUs retain the full product UUID in a compact encoding. They use 25 characters in production and 30 with TEST-. New SKU validation reserves the test prefix and rejects oversized input without silently truncating business SKUs.

## Delivered acceptance criteria

- [x] Create and reuse a default Hostinger physical-product anchor, including before any packaged variants exist.
- [x] Keep the anchor a draft with tracked zero stock and exclude it from checkout SKU adoption and direct external editing.
- [x] Copy the full gallery to the anchor and initialize empty variant galleries with only the main image.
- [x] Run independent variant image requests concurrently and retain successful per-target results after partial failures.
- [x] Preserve creation and image receipts; hold uncertain operations for review rather than blindly duplicating them.
- [x] Detect legacy multi-image variants and prevent another image being appended when replacement is required.
- [x] Generate anchor SKUs within 30 characters including TEST- and correct existing anchors in place without changing product/variant IDs.
- [x] Align local/provider validation and form limits with the effective SKU limit; bound generated legacy-publication fallback SKUs.
- [x] Preserve categories, existing checkout mappings, pricing and inventory policy.
- [x] Verify the local test banner and fixed prefix; normalize aggregate database connection errors that interrupted development rendering.

## Verification

Lint, TypeScript, production build and git diff --check passed. The default suite passed 46 tests, with 11 optional database suites skipped; all 14 UI tests passed. Dedicated MySQL validation passed 11 anchor/gallery checks and five environment/publication/upgrade checks. The existing full catalogue/inventory/order/checkout regression passed after the image-policy update. Migration 0014 was also verified on disposable MySQL 8.4 and MariaDB 11.8 during implementation.

The supplied [TEST] Akhrot anchor was verified with both local images and the corrected 30-character SKU TEST-AN-JXBuOEHLTwuykhXAwc1g6g. Its physical-product/default-variant IDs, draft status and images remained unchanged during SKU correction. Its two existing checkout products retained their mappings and three legacy images each; no further variant images were appended.

## Accepted limitations and deferred work

- Automatic image replacement/removal remains blocked by the documented Hostinger API. Existing variant images must be removed in Hostinger Store Manager before synchronization can initialize the current main image.
- The anchor's existing thumbnail is not reordered by reattaching an already copied image. Local removals do not delete remote copies.
- Public-server deployment and post-release verification are user-managed. No bulk backfill or product reclassification was performed.
- Existing business SKUs longer than 30 characters require explicit editing; historical values and applied migrations were not rewritten.

## Requirement documents

- [Specification](spec.md)
- [Requirements](requirements.md)
- [Implementation plan](plan.md)
- [Progress and validation](progress.md)
- [Completed tasks and deferred work](todo.md)
- [PR description](pull-request.md)
