# MySQL migration management

Use MySQL 8.4 with InnoDB. Migrations require schema DDL/TRIGGER privileges. With binary logging enabled, the server must allow trigger creation (`log_bin_trust_function_creators=1`), or a DBA must apply the migrations with appropriate privileges. Local Compose keeps that global setting disabled: use a private DBA environment file for migrations, then the application account for runtime and transfer. The application uses MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER and MYSQL_PASSWORD; `DATABASE_URL` and PG variables are not read. Inside Compose use `MYSQL_HOST=mysql`; on the workstation use 127.0.0.1 and port 3306. Configure matching credentials in the private environment files. The server creates the database/user on first initialization; migrations create application tables.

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
