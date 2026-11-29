# Migration management (ISSU-5)

This guide covers PostgreSQL schema changes. For login, account provisioning/reset, and catalogue operations, use the separate [admin management guide](../admin/README.md).

## Prerequisites and connection settings

Run commands from `apps/frontend/` or the extracted source package with Node.js 22 or 24 and dependencies installed (`npm ci --include=dev`). Supply a reachable PostgreSQL database using server environment variables or a private file selected by `--env-file`:

```dotenv
PGHOST=your-postgresql-host
PGPORT=5432
PGDATABASE=jmintl_backend_db
PGUSER=your-database-user
PGPASSWORD=your-database-password
```

`DATABASE_URL` is not read by the current connection configuration. Credentials remain private and out of Git. Existing process environment variables take precedence over loaded file values; `--pg-host` explicitly overrides the host from either source. Inside Compose, use `PGHOST=postgres`; commands running on your workstation can use `--pg-host 127.0.0.1` with the local published port. A hosted app needs a database reachable from that host. See [connection configuration](../integrations/README.md).

## Initial schema setup

For local host commands using the Compose environment:

```sh
npm run migration:status -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run migration:run -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run migration:check -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
```

For direct Next.js configuration, use `--env-file .env.local` and omit the host override. For production, supply the intended production PG settings and omit the local file/override. Migrations create application tables, not the PostgreSQL server/database itself or an admin account. After schema setup, follow [admin account provisioning](../admin/README.md#account-management).

## Storage and rollback policy

Migrations are SQL files under `migrations/`, recorded in `app_migrations`, serialized with an advisory lock, and applied transactionally. Re-running `migrate` skips applied files. Migration 0001 creates the admin/category tables and indexes. Migration 0002 adds private product drafts and bounded draft picture storage for explicit publishing. Migration 0003 moves legacy draft pictures to per-picture records, preserving bytes/main selection and uncertain attachment state, and removes the superseded single-picture columns. Apply migrations through 0003 before serving the updated admin screens; migration generation alone does not apply it. These migrations preserve existing products, categories, accounts, and draft pictures. Deploy 0003 as a controlled release: older admin versions expect the removed columns and must not continue writing drafts across the schema switch. There is no automatic down migration: back up the database before production changes and use a reviewed forward correction or restore. Removing these tables would remove admin access and category assignments. Migration commands need the source package and installed dependencies; the HTTP runtime uses standalone output.

## Commands

Use the dedicated manager from `apps/frontend/` (or the extracted source package):

```sh
npm run migration:create -- add-product-notes
npm run migration:status
npm run migration:check
npm run migration:run
```

`create` generates the next numbered SQL file without needing a database. Edit and review that file before running it. The manager owns the transaction: do not put BEGIN/COMMIT/ROLLBACK or nontransactional operations such as CREATE INDEX CONCURRENTLY inside a migration. It does not infer schema changes from entity classes.

`status` reports pending/applied files and any history integrity problems without changing the database. `check` also exits unsuccessfully when migrations are pending, making it suitable for a deployment readiness check. `run` applies pending files once, under an advisory lock, and records each SHA-256 checksum. All pending files in a run share a transaction; failure rolls back that entire run. Scripts applied by earlier successful runs remain applied. Repeating a successful run does nothing. Edited, missing, duplicate-version, or out-of-order history blocks execution. Keep applied files unchanged and add a new numbered migration for corrections.

Pass connection options after `--` when needed, for example:

```sh
npm run migration:status -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run migration:run -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
```

The older `npm run admin -- migrate` command remains an alias using the same manager. A database initialized with the earlier runner has no recorded checksums; status calls these rows `unverified`. Review those files against the original deployed versions before explicitly adopting their current contents:

```sh
npm run migration:run -- --adopt-legacy
```

Adoption records the reviewed current file checksums; it cannot prove the original historical SQL. The command also applies any pending files. Status and check never silently adopt history. There is no automatic destructive rollback or startup schema synchronization. Run migrations as a controlled release step before serving the new app version; generating files alone does not configure production PostgreSQL or create an admin account.

Concurrent `create` commands use an exclusive `.create-lock` file. If a command crashes and leaves that file behind, first confirm no generator is still running, then remove the stale lock and retry. Concurrent database migration runs use the existing advisory lock and bounded database timeouts; a timed-out waiting command can be rerun after the other run finishes.

The manager's disposable-database checks can be run with `MIGRATION_TEST_DATABASE=1`, a database named exactly `issu5_migrations_test`, and its connection variables using `node --conditions=react-server --import tsx --test tests/migrations.test.ts`. Those tests intentionally create/drop test tables and test failed migrations; do not use application data.



The gallery upgrade test uses `GALLERY_UPGRADE_TEST=1` and a disposable database named exactly `issu5_gallery_upgrade_test`; run `node --conditions=react-server --import tsx --test tests/gallery-migration.test.ts` with that database's PG variables. It resets the disposable public schema, applies migrations 0001/0002, seeds legacy pictures, and verifies 0003 preserves bytes and ready/uncertain/uploading states. Never run it against application data.

### ISSU-6 stock migration

`0004_variant_stock_snapshots.sql` adds synchronized variant stock snapshots, bounded public API rate counters, and durable checkout creation receipts. Apply it through the existing migration manager before deploying the stock-aware checkout code. It does not alter provider stock or migrate existing products into a new inventory authority. New observations populate snapshots on demand. Keep checkout receipts while attempts may still be retried; review retention operationally rather than deleting uncertain receipts automatically.

### Independent catalogue migration

`0005_independent_catalogue_inventory.sql` adds independent products, packaged SKUs, local images/category links, immutable inventory movements, permanent external mappings, provisioning receipts, order-line baselines and review records. It neither imports nor mutates live Hostinger data. Adopt existing items explicitly using the admin Hostinger SKUs page; new local products start private. Apply before deploying this revision and retain earlier migrations unchanged.

`0006_inventory_posting_sequence.sql` gives inventory movements a monotonic posting sequence and wall-clock posting timestamps. Recent history uses this sequence so balances remain ordered when one reconciliation transaction posts several movements. Apply 0005 and 0006 together before enabling the independent catalogue workflow.

`0007_hostinger_business_references.sql` adds a store-scoped Hostinger catalogue reference to local products and renames variant mappings to `hostinger_product_id` and internal `checkout_reference_id`. It preserves existing mapping values. Operators link only a physical product ID; the checkout reference is automatically resolved. Existing catalogue references remain empty until explicitly provided.


`0008_catalogue_automation_receipts.sql` adds persistent product synchronization feedback, store-bound physical-product creation receipts and per-variant/image attachment receipts. Known legacy receipt stores are backfilled from existing mappings; unmapped receipts remain unscoped and cannot be replayed automatically. Image-copy receipts intentionally survive local image removal. Apply before using automatic catalogue saves; migrations do not create or alter live Hostinger records.


`0009_payment_first_confirmation.sql` changes current/new catalogue variants to payment before admin confirmation, records observed provider enforcement mode and adds audited order decisions. Already-applied sales and historical baselines remain confirmed; migration does not reverse inventory history. Synchronize existing physical products afterward to disable provider stock enforcement while retaining quantity mirrors. Only the admin confirmation transaction allocates stock for new paid orders. The migration itself makes no provider calls or customer payments.


`0010_order_payment_readiness.sql` retains provider order/paid totals and cached payment readiness on imported lines. Captured history is initialized as ready; other statuses require a fresh authenticated order read. A `not_required` order is ready only when both validated totals are known and paid total covers total. This migration neither confirms an order nor allocates stock. Refresh Orders afterward to populate the live totals and readiness.


`0011_order_history_refund_followup.sql` adds store-scoped operational order snapshots, append-only timeline events, refund follow-up cases and durable update receipts. Known imports, decisions and inventory allocations are backfilled with their recorded times; unknown historical transitions, placement and refund amounts remain unknown. Provider refresh later adds authenticated observations and opens follow-up for rejected orders with a known refundable paid balance. Customer contact/address payloads are not persisted. Timeline events are immutable; corrections are new events. Apply before serving the order detail route. This migration performs no provider operation, refund transfer, order decision or stock movement.
