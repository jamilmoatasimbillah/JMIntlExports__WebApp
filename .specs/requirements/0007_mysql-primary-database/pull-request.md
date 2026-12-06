# ISSU-7: Move primary data to MySQL and protect shared-store test activity

Move the application's primary database from PostgreSQL to MySQL, with compatibility for hosted MariaDB, while preserving catalogue, stock and order history. Add protected test ownership for environments sharing a Hostinger store: only exact `APP_ENV=production` selects production records. Missing or other values select test mode, independently of `NODE_ENV`.

For example, saving a test product named `Nuts` with SKU `NUTS` stores and synchronizes `[TEST] Nuts` and `TEST-NUTS`. Removing a marker in a save request restores it. Switching APP_ENV preserves the record's original ownership. Existing unmarked production products remain stored and are visible in production mode.

## Changes

- Replace primary database infrastructure and application SQL with MySQL access, preserving exact amounts, UTC reads, binary/JSON values, transactions, idempotency and immutable audit records.
- Archive the original PostgreSQL migration lineage and add explicit transfer tooling with an empty-target guard, source read-only snapshot and row/content verification.
- Add checksum-verified MySQL migrations, MariaDB dialect adaptation, read-only diagnosis and strict recovery for the observed empty initial-migration failure. Failed or interrupted DDL cannot be blindly retried.
- Correct pooled connection initialization, idle-session retirement and lock cleanup. Keep native driver state and credentials out of development serialization and error output.
- Omit rejected blank descriptions from Hostinger creation/update payloads. Preserve known creation IDs, uncertain receipts and allowlisted provider failure identifiers.
- Add migration 0013 for durable product, variant, draft and category ownership, environment-specific checkout receipts and order classification. Backfill recognized test markers while retaining unmarked legacy records as production.
- Enforce test names/SKUs and environment ownership across local saves, provider mutations, linking/adoption, galleries, storefront availability and checkout. Show a runtime test banner and fixed form prefixes.
- Classify mapped orders using durable SKU ownership. Label test orders and hold mixed or unknown-item orders for review; block cross-environment inventory allocation, order decisions, refund edits and receipt replay.
- Update environment examples, operating guides, central issue documents and the v0.0.5 deployment source package.

## Validation

Recorded implementation checks passed:

- Lint, strict TypeScript, production build/standalone preparation and `git diff --check`.
- Default tests: 43 passed; 10 optional database checks skipped in that run.
- UI render tests: 14 passed.
- Environment and upgrade suite: five tests passed on each of disposable MySQL 8.4 and MariaDB 11.8.
- Existing full catalogue workflow passed on both engines; admin authentication, drafts, publication, categories and remote editing passed on isolated MariaDB with mocked provider requests.
- Built-app HTTP checks confirmed that the same build shows the test banner in test mode and omits it with runtime `APP_ENV=production`.
- Earlier local cutover verified 57 source records across 24 tables. Later transfer changes for the ownership columns received a syntax check; a new PostgreSQL transfer was not run during the APP_ENV follow-up.

User-authorized live verification recovered Kismis 100g and created a labeled draft test product with two synchronized variants, images, local category and stock balances. No customer order or payment was placed. Subsequent APP_ENV implementation tests used disposable databases and mocked provider mutations.

## Release requirements

1. Back up the target database and review migration status and existing test markers. Coordinate schema application with the app rollout; the previous app does not populate the new ownership fields.
2. Apply the checksummed migration lineage through `0013_application_environment.sql` using the migration manager. Inspect any failed/partial DDL with `migration:diagnose` before recovery. Do not edit applied migration files or clear failed history to force a retry.
3. Configure `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, the admin origin and the existing private Hostinger integration settings. Set `APP_ENV=production` explicitly for the real production app; use `APP_ENV=test` for previews.
4. Restart/redeploy, verify the environment banner and catalogue scope, and review synchronization for any legacy test SKU renamed by the migration.

Production migration 0013 and deployment were not applied automatically. Earlier production initial-schema recovery remained deferred at the user's request; closure did not recheck or alter that server state.

## Known limits and deferred work

- App test markers do not enable native Hostinger test-payment status or prevent real charges. Marked names/SKUs carry into shared-store order line items; provider payment settings remain separate.
- Existing products are preserved. Environment filtering can hide production records from the default test view.
- Unmarked historical SKUs beneath recognized test products receive unique bounded `TEST-` identifiers and require synchronization review. Test-related historical orders transferred from PostgreSQL enter a conservative review hold requiring explicit ownership review.
- Inactive Kismis 200g recovery remains outside the approved retry scope. Hostinger category creation/renaming remains unavailable through the documented integration.
- Provider writes are not atomic with the application database. Uncertain creation/image receipts continue to require review. The existing payment-first checkout policy remains in place: admin confirmation allocates stock after payment.

ISSU-7 was completed at the user's request on 2026-12-06 with these release boundaries. This repository document supplies the PR title and description; it does not publish a remote pull request.

Related: [issue](issue.md), [specification](spec.md), [requirements](requirements.md), [verification history](progress.md).
