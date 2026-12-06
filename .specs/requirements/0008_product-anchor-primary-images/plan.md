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
