# Completed tasks — ISSU-8

Status: Completed at user request on 2026-12-07.

- [x] Add migration 0014, durable anchor creation and image receipts, preserving historical mappings.
- [x] Create and verify zero-stock draft anchors; expose their identity and protect them from checkout SKU adoption.
- [x] Copy the full gallery to the anchor and only the main image to empty variants, using concurrent variant requests.
- [x] Detect legacy extras, prevent duplicate appends and report manual cleanup/replacement needs.
- [x] Handle omitted optional provider descriptions so anchor gallery copying can complete.
- [x] Verify the local default-test banner and fixed prefixes; normalize aggregate connection errors that broke rendering.
- [x] Generate compact anchor SKUs within 30 characters including TEST-; enforce matching server/form limits and bounded generated fallbacks.
- [x] Correct the supplied test anchor in place and preserve its IDs and images.
- [x] Complete lint, type check, production build, default/UI and focused database regressions, and whitespace checks.
- [x] Update the admin wiki and deployment archive.
- [x] Generate issue.md and pull-request.md and mark the infrastructure tracker completed.

## Deferred outside the closed implementation

- Automatic image deletion/replacement: provider-blocked by the documented API. Existing variant images require cleanup in Hostinger Store Manager.
- Public-server deployment, inspection of that server's runtime/migration state, and hosted post-release verification: user-managed.
- Bulk backfill, reclassification of existing products, and automatic shortening of existing business SKUs.
