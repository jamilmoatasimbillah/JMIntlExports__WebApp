# ISSU-8: Add Hostinger product anchors and separate anchor galleries from SKU images

Give each local catalogue product a dedicated Hostinger physical-product anchor for shared details and the full image gallery. Keep it a draft with tracked zero stock while preserving the separate physical products and permanent checkout mappings used by packaged variants.

Previously, every packaged SKU received the whole gallery and changing its main image could append another copy. Empty variants now receive only the current main image, with independent requests running concurrently. Existing images that need replacement or legacy cleanup are reported for Store Manager review; the app does not append another image or recreate checkout products to simulate replacement.

## Changes

- Add forward migration 0014 for anchor creation receipts, remote gallery receipts and primary-image state. Preserve historical references and uncertain/deleted-image receipts, and flag ambiguous historical thumbnail selections for review.
- Provision anchors before variants exist, retain confirmed creation IDs through interrupted setup and prevent anchors from being adopted as checkout SKUs or edited through the external product editor.
- Separate bounded full-gallery copying to the anchor from single-main-image initialization on empty variant products. Verify the resulting single primary image and retain per-target warnings and successful receipts.
- Accept omitted optional descriptions in provider product summaries so successful anchor setup can proceed to image copying.
- Generate AN- anchor SKUs using a 22-character encoding of the full UUID: 25 characters in production, 30 with TEST-. Synchronization corrects older anchor SKUs in place.
- Enforce the 30-character effective SKU limit in new local/provider writes. Test-mode inputs allow 25 entered characters; production allows 30. Generate bounded fallback SKUs for unassigned legacy publication variants with long provider IDs.
- Show anchor identity/status and owner links, update image-policy guidance and retain the local test-mode banner/fixed prefix behavior.
- Normalize aggregate MySQL connection failures to safe plain errors so development error rendering can recover without exposing nested connection details.

Categories, business SKU identities, prices, inventory policy and checkout product/variant mappings remain unchanged. Existing long business SKUs are not automatically shortened.

## Validation

- Lint, type check, production build and git diff --check passed.
- Default tests: 46 passed; 11 optional database suites skipped. UI tests: 14 passed.
- Dedicated MySQL checks: 11 anchor/gallery regressions, including concurrent initialization, no duplicate append, manual-cleanup continuation and in-place SKU shortening; five environment/publication/upgrade checks passed.
- Existing full catalogue/inventory/order/checkout regression passed after the gallery split. Migration 0014 was previously exercised on MySQL 8.4 and MariaDB 11.8.
- Verified the authenticated local new-product page shows TEST APP and the permanent [TEST] marker. Verified the supplied test anchor contains both images and uses TEST-AN-JXBuOEHLTwuykhXAwc1g6g without changing its physical/default-variant IDs. No checkout, payment or product deletion/recreation was performed.

## Release and limitations

1. Apply migration 0014 through the existing migration manager before running this source; retain the preceding migration lineage, including 0013.
2. Rebuild/recreate the actual public-server frontend from the updated source. Only exact APP_ENV=production selects production; absent or other values select test mode.
3. Verify the runtime banner, record scope and synchronization status. Existing products gain anchors on save/synchronization; no unattended bulk backfill is included.

Public-server deployment remains user-managed. Hostinger's documented API has no image deletion/replacement endpoint, so automatic in-place replacement is deferred. Existing variant images require Store Manager cleanup before the app attaches the current main image. The supplied test product's two legacy variants still have three images each and show this cleanup warning. The anchor retains already copied gallery images without duplicating them just to change its thumbnail.

ISSU-8 was completed at the user's request on 2026-12-07 with these boundaries. This file supplies the PR title and description; it does not create or publish a remote pull request.

Related: [issue](issue.md), [specification](spec.md), [requirements](requirements.md), [validation history](progress.md).
