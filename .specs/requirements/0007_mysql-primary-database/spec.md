# ISSU-7: MySQL primary database and protected application test mode

Status: Completed at user request on 2026-12-06. Production release work remains separate.

## Outcome

Use MySQL as the application's primary database while preserving admin identity, drafts, catalogue, stock ledger, automation receipts, orders and refund history. Support both local MySQL 8.4 and hosted MariaDB 11.8. Keep existing commerce workflows and unrelated infrastructure services intact.

## Database scope

Provide server-only pooled access, parameterized SQL, exact bigint handling, UTC timestamps and compatible JSON/binary/boolean values. Preserve transaction behavior, idempotency, connection-scoped lock cleanup and immutable audit records.

Maintain a new checksum-verified MySQL migration lineage and retain historical PostgreSQL migrations unchanged. Diagnose interrupted MySQL/MariaDB DDL without blind retries. Provide strictly guarded recovery for the observed empty initial-migration failure and an explicit, source-preserving transfer into an empty MySQL target. Neither recovery nor production cutover runs automatically.

## Shared-store test mode

Only exact `APP_ENV=production` selects production. Unset, empty and all other values select test mode, independently of `NODE_ENV`. Resolve the mode on the server at runtime and show a test banner with fixed form prefixes.

Persist immutable test ownership on catalogue products, variants, drafts and categories. Enforce canonical `[TEST] ` product names and `TEST-` SKUs on saves and provider writes, including crafted requests that omit markers. Creation and image receipts inherit their owner's scope; checkout receipts are environment-specific. Switching the deployment mode cannot promote a stored test product.

Migration 0013 recognizes existing test markers and preserves unmarked legacy records as production. Existing unmarked SKUs beneath marked test products receive unique bounded test identifiers and require synchronization review. Environment filtering preserves records while limiting listings, edits, images, checkout and stock activity to the selected scope.

Classify mapped orders from durable SKU ownership and available provider evidence. Label test orders and hold mixed or unknown-item orders for review. Prevent cross-environment inventory allocation, order decisions, refund edits and receipt replay. Marked product names/SKUs appear in shared-store order line items.

## Provider corrections

Omit blank optional descriptions from Hostinger product creation/update requests, preserve existing remote text when a blank update cannot clear it, and retain allowlisted failure identifiers without exposing credentials. Preserve uncertain creation receipts and known provider IDs throughout recovery.

## Verification and release boundaries

Verify fresh and upgraded MySQL/MariaDB schemas, default and explicit production modes, marker tampering, environment switches, mixed orders and existing commerce workflows using disposable databases and mocked provider mutations. Run lint, types, UI checks, production build and whitespace checks. Record actual results in [progress.md](progress.md).

Cloud migration 0013, app deployment and previously deferred production recovery require separate release authorization. Do not delete existing products or import local test data into production. Native Hostinger payment configuration remains provider-controlled: app test labels do not disable real charges. Remote category automation and inactive Kismis 200g recovery remain deferred.
