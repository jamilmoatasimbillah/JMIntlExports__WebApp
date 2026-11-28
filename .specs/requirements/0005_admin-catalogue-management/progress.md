# ISSU-5 progress

## Status

Implemented and verified locally; ready for review. Deployment, production database connectivity, and production admin provisioning have not been performed. The issue has not been closed.

## Delivered

- Committed the specification and plan as `deaf4a9` before implementation.
- Added versioned, transactionally applied migrations for accounts, hashed sessions, shared login throttling, local categories/assignments, and durable creation receipts.
- Added hidden-password operator commands for migrations, account creation, password reset/session revocation, and expired authentication record cleanup.
- Implemented eight-hour opaque sessions, scrypt password hashes, origin validation, authorization on every management action, and protected route access.
- Added responsive admin login, category CRUD, physical product creation/editing/archive, variant prices, stock quantities, and stock tracking.
- Kept categories in PostgreSQL and products/prices/stock authoritative in Hostinger. Separate saves expose local assignment failures without repeating product creation.
- Added exact currency conversion, full currency-price preservation, stale-value detection, read-back after saves, and safe handling of ambiguous creation responses.
- Added public category filtering across the public sales channel, with unfiltered catalogue fallback when category data is unavailable.
- Read-only live inspection confirmed management summaries expose `title` and omit existing descriptions. Product editing preserves descriptions unless explicitly replaced.
- Disabled Next.js development Server Function argument logging after browser verification revealed that its default logging prints action arguments. Only disposable fixture credentials were used during that check.
- Added operator/configuration documentation and deployment-package inclusion of migrations/admin instructions. No dependencies or infrastructure services were added.

## Verification

- Lint, strict type checks, production webpack build, and standalone asset preparation passed.
- All 14 tests passed, including the explicitly enabled isolated-database suite. Coverage includes session expiry/rotation, cookie policy, unauthorized mutations, origin checks, throttling, revoked-token replay, password-reset revocation, category uniqueness/rollback/cascade, stale product/stock detection, creation receipts, failed assignment recovery, exact currency conversion, full price payloads, and existing checkout regressions.
- Applied migrations twice to a disposable `issu5_test` PostgreSQL database; second run safely skipped applied migrations. Provisioned a fixture account with hidden terminal prompts.
- Browser checks passed for login, live read-only management listing/editor values, local category creation/assignment, public category filtering, sign-out and anonymous-route redirection. Inspected category layout at 390px width.
- Tests mock all Hostinger writes. No live product, pricing, inventory, checkout/payment, or Hostinger collection changes were made.
- Final whitespace and deployment archive inclusion checks are recorded below after completion.

## Limits and operational work

- Production deployment and account provisioning require the documented environment, reachable PostgreSQL, migrations, and an operator-supplied admin email/password. No production credentials were created.
- Categories do not synchronize to Hostinger collections. Existing nonphysical products are listed but edited in Store Manager; variant creation/deletion, images, and permanent product deletion remain excluded.
- Hostinger conditional-write support is unverified. Refresh-and-compare detects changes before saving, but an order/stock update can race between the final read and write. Description changes are not detectable from the provider summary.
- Creation accepted remotely before a crash can leave a pending receipt requiring operator reconciliation; no automatic duplicate retry occurs.
- Public category enumeration is bounded at 20,000 products; failure falls back to unfiltered shopping.

## Final delivery checks

- `git diff --check` passed.
- Regenerated the source deployment ZIP and verified it includes migration 0001, the operator command, session implementation, and admin instructions. Adjusted the packaged root README's admin link.
- Final lint passed after the packaging/documentation changes; application types/build/tests had already passed after the last runtime changes.
- Stopped the local preview and removed the disposable test database/container. Existing project services and databases were not changed.

## Migration manager follow-up

Started the requested extension of the existing migration runner: dedicated generation/status/check/run, checksums, and explicit legacy adoption. Existing forward-only migration policy remains in place. Implemented and verified locally.

- Added migration:create/status/check/run with ordered SQL generation, SHA-256 history validation, advisory locking, and transactional application. Kept admin migrate compatibility.
- Legacy checksum-less rows are explicitly unverified and require reviewed --adopt-legacy. Status/check remain read-only; check exits nonzero for pending files.
- Passed generator/history unit checks and all three migration tests with an isolated PostgreSQL database. Confirmed two concurrent runs apply a migration only once and failed later SQL rolls back the entire pending batch.
- Verified real CLI status -> run -> check -> admin migrate against the disposable database using the repository's actual initial migration.
- Default suite passed 15 tests with the two opt-in database suites skipped. The migration database suite was separately enabled and passed. Existing admin/session behavior was unchanged.
- Lint, types, production build, whitespace checks, and source ZIP inclusion checks passed. No production schema was changed.

## Documentation reconciliation

Found obsolete foundation-only claims in the root README, foundation wiki, and frontend project mappings. Connection instructions omit explicit DATABASE_URL limitations; direct and Compose admin origins need separate examples. Updating current documentation without rewriting completed historical issues.

- Updated the root README, wiki index/foundation/integrations/storefront/deployment/admin guides, and frontend project mappings to reflect the implemented application.
- Added explicit login URLs, five-variable PG connection examples, DATABASE_URL limitations, migration release commands/rollback restrictions, initial admin provisioning, and production database reachability requirements.
- Added missing ADMIN_ORIGIN to the direct-development template and corrected the Compose example to port 7880. Ignored local environments were not changed. Documented production-mode HTTPS requirements.
- Packaged the complete wiki so cross-guide links resolve in the source ZIP. Checked local links in nine current documentation files and links in seven packaged documentation files; all passed.
- Lint, strict type checking, production build/standalone preparation, source packaging, and git diff --check passed. No runtime behavior, deployed configuration, database, or live store records changed.

## Separate operating guides

Splitting migration/schema operations from admin/account/catalogue operations at the user's request. Updating references and source-package links; validation pending.

- Created wiki/migrations/README.md for schema prerequisites, connection options, generation/status/check/run, checksums, legacy adoption, transactional rollback/recovery, and migration test instructions.
- Kept login, account creation/reset/cleanup, session policy, and catalogue operations in wiki/admin/README.md with migration prerequisites linked separately.
- Updated root/wiki/deployment/integration links and packaged README rewriting; regenerated the ZIP and verified both guides and all local/package document links.
- Lint, types, production build/standalone preparation, and git diff --check passed. No runtime or database changes.
