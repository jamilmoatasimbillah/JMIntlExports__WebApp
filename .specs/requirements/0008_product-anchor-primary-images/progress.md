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
