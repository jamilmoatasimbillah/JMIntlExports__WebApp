# MySQL migration management

Use MySQL 8.4 or MariaDB 11.8 with InnoDB. Migrations require schema DDL/TRIGGER privileges. With binary logging enabled, the server must allow trigger creation (`log_bin_trust_function_creators=1`), or a DBA must apply the migrations with appropriate privileges. Local Compose keeps that global setting disabled: use a private DBA environment file for migrations, then the application account for runtime and transfer. The application uses MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER and MYSQL_PASSWORD; `DATABASE_URL` and PG variables are not read. Inside Compose use `MYSQL_HOST=mysql`; on the workstation use 127.0.0.1 and port 3306. Configure matching credentials in the private environment files. The server creates the database/user on first initialization; migrations create application tables.

From `apps/frontend/` with Node.js 22/24 and dependencies installed:

```sh
npm run migration:create -- add-product-notes
npm run migration:status -- --env-file .env.local
npm run migration:run -- --env-file .env.local
npm run migration:check -- --env-file .env.local
```

For Compose credentials, use `--env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1`. Process variables take precedence over file values; the explicit host flag wins over both. `admin migrate` remains an alias. `status` is read-only; `check` fails for pending, changed, missing, unverified or failed history. Never edit applied files. Add a new numbered SQL file for corrections.

The manager uses a connection-scoped named lock, SHA-256 checksums and durable applying/applied/failed states. Each statement runs separately. MySQL DDL commits implicitly: a later failure does **not** roll back earlier schema changes. A failed or interrupted migration blocks automatic replay. Stop writers, inspect the partial schema, restore the pre-release backup or repair it under review, then reconcile the history only after verifying every statement. Never delete a failure record merely to retry partially applied SQL. `--adopt-legacy` only adopts reviewed null checksums; it cannot bypass a failed state.

Migration files support standalone statements and single-statement SIGNAL triggers; stored-program bodies, DELIMITER, block comments and transaction-control statements are unsupported. Migration 0012 preserves character-count limits for non-ASCII names/notes. Migration 0001–0011 creates accounts/sessions/categories, draft galleries, stock/checkout receipts, independent catalogue/inventory and mappings, automation receipts, payment-first confirmation, payment readiness and order/refund history. UUID values remain stable character identities; exact bigint values stay strings until explicitly validated by domain code. Generated nullable keys enforce one primary image. Separate UPDATE and DELETE triggers keep inventory movements and order events immutable.

This is a new MySQL history. Original PostgreSQL scripts are preserved byte-for-byte in `legacy-postgres/migrations/`; never apply those files to MySQL or copy PostgreSQL migration history into it. See [transfer and cutover](mysql-transition.md).

Concurrent file generators use `.create-lock`; remove a stale file only after confirming no generator is active. MySQL named locks are released before connections return to the pool, including failure paths.

Database regression suites require explicit opt-in flags and exactly named disposable databases. They recreate their fixtures and must never target application data. Relevant flags include ADMIN_TEST_DATABASE, CATALOGUE_TEST_DATABASE, MIGRATION_TEST_DATABASE, GALLERY_UPGRADE_TEST, ISSU6_TEST_DATABASE and CATALOGUE_AUTOMATION_UPGRADE_DATABASE. Provider writes are mocked.

Authoritative MySQL behavior: [implicit DDL commits](https://dev.mysql.com/doc/refman/8.4/en/implicit-commit.html), [connection-scoped locking functions](https://dev.mysql.com/doc/refman/8.4/en/locking-functions.html).

## MariaDB and initial-failure recovery

The runner detects the actual server engine with SELECT VERSION(). On MariaDB it adapts the known regex, generated primary-image key and CHECK-alter syntax differences while keeping original migration files and SHA-256 history unchanged. Runtime reads also decode MariaDB JSON aliases into the same application objects. MySQL SQL is unchanged. Future DDL changes must be tested on both engines.

Diagnose connectivity, server version, history and existing table names without changing the database:

```sh
npm run migration:diagnose -- --env-file ../../env_files/.env.frontend.production
```

An earlier 0001 run on MariaDB can create admin_accounts, admin_sessions, its expiry index and admin_login_attempts before failing at REGEXP_LIKE in product_categories. Repeating run is intentionally blocked. The following recovery is restricted to exactly that empty prefix:

```sh
npm run migration:run -- --env-file ../../env_files/.env.frontend.production --recover-initial
npm run migration:check -- --env-file ../../env_files/.env.frontend.production
```

Stop writers and retain a backup before recovery. The guard checks server engine, original checksum, single failed history row, exact existing tables, column types/defaults/collations, indexes, foreign key/cascade, account email constraint, absence of triggers and zero rows. It refuses any unexpected schema or existing records. It retains the three tables and executes only the missing initial statements, marks 0001 applied only after success, then applies pending migrations. It is not a general failed-migration reset, does not drop tables or delete history, and cannot be combined with --adopt-legacy. A failure during recovery can still commit partial DDL and requires inspection; do not repeat it blindly.

New failure messages identify the statement number and safe database error code/number without printing raw SQL, values or connection settings. A previously failed history row does not retain the original database exception; use the first failure output and read-only diagnosis.

Migration 0013 adds permanent application test ownership. Run it as a reviewed release step before the app with APP_ENV support; do not assume a production Node build selects production records. See the deployment guide for classification/backfill and interrupted-DDL guidance. No cloud migration is performed by development tests.

Legacy PostgreSQL transfer into a schema with 0013 derives ownership for canonical `[TEST] ` records and their variants while retaining source bytes. Test-related historical orders enter a conservative mixed/review hold that needs explicit ownership review; the import does not infer native test payments or automatically release that hold. Noncanonical or mismatched legacy test name/SKU markers stop transfer for an explicit mapping review. Unmarked legacy records retain production ownership.

## Trigger definers after a remote-access account change

MySQL/MariaDB triggers execute as their DEFINER. Removing/replacing a Hostinger remote-access account can leave guards referencing a nonexistent user/host, producing `ER_MALFORMED_DEFINER` on otherwise valid catalogue writes. Migration 0015 recreates the eight existing environment-ownership and immutable-history guards under `CURRENT_USER`, with identical names, tables, events, timing, and bodies. It changes no accounts, grants, or stored application records.

Apply through the migration manager with the supported database owner after reviewing existing trigger definitions/history. DDL commits implicitly. If a later remote-account/allowed-IP change removes that definer again, review and repair trigger ownership as a forward migration; do not bypass the guards or create an unrestricted account as a workaround.
