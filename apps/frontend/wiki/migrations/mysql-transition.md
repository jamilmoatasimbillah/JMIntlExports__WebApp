# PostgreSQL to MySQL transition

ISSU-7 changes the application engine to MySQL 8.4. Preserve the PostgreSQL database and a backup before switching. The migration files now target MySQL; the untouched originals live under `legacy-postgres/`. The old `pg` package remains solely for offline transfer.

## Controlled cutover

1. Back up PostgreSQL with `pg_dump` and retain the previous application revision/environment. Confirm legacy migrations through 0011 are applied. Stop every application/worker writer and keep them stopped throughout transfer and validation; a read-only snapshot alone does not capture later writes.
2. Configure a fresh MySQL database with InnoDB/utf8mb4, matching MYSQL_* application values and a distinct server root password. Keep it separate from `.data/postgres`. Compose uses `.data/mysql` and the `mysql` hostname. Large pictures require `max_allowed_packet` of at least 64 MiB (configured in Compose).
3. Start MySQL: `docker compose up -d mysql`. From `apps/frontend/`, apply migrations with a private DBA environment file (`--env-file /private/path/migrations.env`) containing the same MYSQL_HOST/PORT/DATABASE but a privileged migration account. The local server keeps the global trigger-trust setting disabled, so creating audit triggers requires this DBA account. Run migration checks and the application with the regular account using `--env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1`. For direct Node development, use `.env.local` with host 127.0.0.1. Do not provision a duplicate admin before transferring.
4. Prepare two private files outside source control: a source file with PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD and a target file with MYSQL_HOST/MYSQL_PORT/MYSQL_DATABASE/MYSQL_USER/MYSQL_PASSWORD. Both hosts must resolve from where the command runs. From the workstation, use 127.0.0.1 rather than Compose-only aliases.
5. From `apps/frontend/`, run:

```sh
npm run database:transfer -- --source-env /private/path/source.env --target-env /private/path/target.env --confirm-empty-target jmintl_backend_db
```

The explicit confirmation must match the target database name. All target application tables must be empty and all current MySQL migrations applied with valid checksums. Transfer uses a read-only repeatable PostgreSQL snapshot and one MySQL insertion transaction. It preserves primary/foreign keys, binary pictures, JSON contents, UTC microsecond timestamps, exact bigint strings, and explicit inventory/event sequences. Foreign keys and constraints remain enabled. Each table is verified by count and canonical SHA-256 content comparison before commit. A failure rolls back inserted target records and never changes the source; investigate incompatible lengths/values rather than truncating them. A successful rerun against a populated target is rejected.

6. Build/recreate the frontend with MySQL settings. Verify startup connectivity, public catalogue/images, admin sign-in, product/SKU details, stock history and order/refund details. Do not create a customer payment or repeat external product creation to test connectivity. Retain source data and backup until the new system is accepted.

## Recovery and limits

The tool is intended for the current application's schema through 0011 and modest local/export data sizes; it materializes one table at a time and is not a streaming online replication service. Schema creation is a separate step and cannot be rolled back with the data transaction. PG credentials are never runtime fallbacks. Checksum verification covers transferred data, not external provider state. Physical PostgreSQL data files cannot be opened by MySQL.

Before allowing new MySQL writes, rollback can use the preserved PostgreSQL database with the prior application revision and PG environment. After MySQL accepts writes, switching back requires a reviewed reverse data migration/reconciliation to avoid losing those changes. Never run both application revisions as active writers. Production deployment and remote cutover require their own release operation.
