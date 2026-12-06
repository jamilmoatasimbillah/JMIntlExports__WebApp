# ISSU-7: MySQL primary database and protected application test mode

Status: Completed at user request on 2026-12-06.

## Problem and outcome

Replace the application's PostgreSQL primary database with MySQL while preserving existing records and commerce workflows. Support the MariaDB server used by the hosted website and protect test products and orders when development and production share a Hostinger store.

The implementation provides MySQL infrastructure, parameterized database access, a checksum-verified migration lineage, guarded legacy transfer and MariaDB compatibility. Only exact `APP_ENV=production` selects production records; omitted or other values select test mode. Test product names and SKUs receive protected `[TEST] ` and `TEST-` prefixes, and ownership persists across environment changes. Imported orders inherit product ownership; mixed or unknown-item orders are held for review.

Existing products are preserved. Environment filtering changes which products are visible; it does not delete production products.

## Delivered acceptance criteria

- [x] Use MySQL as the primary application database and preserve existing data, identities, stock and audit history.
- [x] Retain original PostgreSQL migrations and provide an explicit verified transfer into an empty target.
- [x] Detect failed or edited migrations, diagnose partial schema state and provide strictly guarded initial-failure recovery.
- [x] Support MySQL 8.4 and MariaDB 11.8; correct pooled connection lifecycle and idle-session handling.
- [x] Correct Hostinger creation requests with blank descriptions and retain safe error diagnostics and uncertain receipts.
- [x] Default to test mode independently of `NODE_ENV`; enforce permanent product/SKU markers and environment boundaries on the server.
- [x] Display a runtime test banner, fixed form prefixes and test order labels; block mixed-order stock decisions and refund edits.
- [x] Provide migration 0013, configuration examples, operating guidance and the refreshed v0.0.5 deployment source package.

## Verification

Lint, TypeScript, production build and whitespace checks passed. The final default suite passed 43 tests with 10 optional database tests skipped; all 14 UI render tests passed. Dedicated environment and upgrade suites passed on disposable MySQL and MariaDB databases, with existing catalogue regressions on both engines and admin workflow regressions on MariaDB. Runtime HTTP checks confirmed that the same build selects its banner using `APP_ENV` at startup/request time. Earlier local cutover verified 57 source records across 24 tables.

## Release boundaries and follow-up

Completion closes implementation scope. Cloud migration 0013 and deployment remain a separate, explicitly authorized release step; they were not applied automatically. The earlier production initial-schema recovery was deferred at the user's request and was not performed by the agent. Inactive Kismis 200g recovery remains deferred. Hostinger category creation/renaming is unavailable through the documented integration.

App test labels do not enable native Hostinger test payments or prevent real charges. Hostinger order line items carry the marked names/SKUs; provider payment status remains separate.

## Requirement documents

- [Specification](spec.md)
- [Requirements and acceptance coverage](requirements.md)
- [Implementation plan](plan.md)
- [Progress and verification record](progress.md)
- [Completed tasks and deferred release work](todo.md)
