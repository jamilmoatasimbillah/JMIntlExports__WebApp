# Admin catalogue operations (ISSU-5)

## Configuration

The login path is `/admin/login` on the application's domain:

| Environment | Login address | ADMIN_ORIGIN |
| --- | --- | --- |
| Direct Next.js development | `http://localhost:3000/admin/login` | `http://localhost:3000` |
| Compose proxy | `http://localhost:7880/admin/login` | `http://localhost:7880` |
| Deployed site | `https://your-domain/admin/login` | `https://your-domain` |

If deployed at the configured store address, the login URL is `https://jm-store.codeken.app/admin/login`. Uploading the source ZIP alone does not enable login: database connectivity, applied migrations, and an operator-created account are required.

The admin area uses its own accounts; a Hostinger account password or API token is never entered into the login form.

Set server-only configuration in the local ignored environment file or your application host's environment settings:

| Variable | Purpose |
| --- | --- |
| `ADMIN_ORIGIN` | Exact browser origin of the application, e.g. `http://localhost:3000` locally or the application's HTTPS origin in production. No path. State-changing admin requests must match this origin. |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Existing application PostgreSQL connection; use `jmintl_backend_db`. The application host must be able to reach this database. |
| `HOSTINGER_API_TOKEN` | Private management API bearer token, server-only. |
| `HOSTINGER_STORE_ID` | Explicit store ID from ISSU-2. |
| `HOSTINGER_SALES_CHANNEL_ID` | Existing public custom channel; used for store currency and public catalogue visibility. |
| `HOSTINGER_STORE_URL` | Existing HTTPS checkout return address. |

The connection configuration uses the five `PG*` variables above. `DATABASE_URL` is not currently supported; supplying that URL alone does not configure the app or migration manager. For a copyable environment example and host-versus-Compose settings, see [connection configuration](../integrations/README.md).

Production login requires HTTPS and uses a Secure, HttpOnly, SameSite=Lax host-only session cookie. Local development uses the corresponding non-Secure cookie. Sessions expire eight hours after login. Logout and operator password reset revoke sessions. Passwords use Node's scrypt with random 32-byte salts, N=32768, r=8, p=3, and 64-byte derived keys; only hashes are stored. Session token hashes are stored in PostgreSQL.

There is no public registration, default password, emailed reset, or user-management screen. Only the admin role exists. Login throttling is shared in PostgreSQL: five attempts per normalized email and 100 globally per 15-minute window. Successful attempts count too. After reaching the limit, wait for the window to expire. The global gate also limits attempts using changing email addresses.

Next.js development Server Function argument logging is disabled in `next.config.mjs` so login passwords are not printed. Keep this setting when debugging authentication.

## Migrations and accounts

Run commands from `apps/frontend/` with Node.js 22 or 24 and dependencies installed:

```sh
npm run migration:run -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run admin -- create --email admin@example.com --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
```

Replace the example email with the intended administrator address. The account command prompts twice for a hidden password of 12–256 characters. Do not put passwords in shell arguments or files. `--pg-host` is optional; use it only to override a container service hostname when running the command on your workstation. Existing environment variables take precedence over values loaded from `--env-file`.

On a deployed server, supply its configured database environment and omit the local env-file and host override:

```sh
npm run migration:run
npm run migration:check
npm run admin -- create --email admin@example.com
npm run admin -- reset --email admin@example.com
npm run admin -- cleanup
```

`create` refuses duplicate emails. `reset` requires an existing account and revokes all its sessions in the same transaction. `cleanup` removes expired sessions and login-attempt records older than one day; run it as an operator as needed. Creation receipts intentionally survive cleanup to prevent accidental duplicate product creation.

Migrations are SQL files under `migrations/`, recorded in `app_migrations`, serialized with an advisory lock, and applied transactionally. Re-running `migrate` skips applied files. Migration 0001 creates only the admin/category tables and indexes; it does not change existing business data. There is no automatic down migration: back up the database before production changes and use a reviewed forward correction or restore. Removing these tables would remove admin access and category assignments. Provisioning and migration commands need the source package and installed dependencies; the HTTP runtime uses standalone output.

A local database on a workstation is not automatically reachable from a remote hosting service. Provision database connectivity separately before deploying admin features. No remote infrastructure or production accounts were changed as part of ISSU-5 implementation.

## Migration manager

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

## Catalogue behavior

- Categories are local storefront groupings with unique slugs. Products can have multiple assignments or none. Deleting a category removes assignments and keeps products.
- Assignments are saved separately from product details. If assignment fails, retry that save on the same product. Products and categories do not participate in a shared transaction across Hostinger and PostgreSQL.
- Public filters intersect assignments with the public sales channel and paginate across all matching public products. Private drafts and archived products are never loaded through the management API into the storefront. Stale external product IDs are ignored in public filters.
- When category storage or indexing is unavailable, the unfiltered public catalogue still loads and shows a recoverable category warning. Public indexing is bounded at 20,000 products; exceeding the bound falls back to the unfiltered catalogue.
- Physical creation publishes immediately; the creation button states this. Add categories and stock settings after creation. Existing nonphysical products are listed, but their metadata/prices/stock are edited through Hostinger Store Manager.
- Existing descriptions are preserved by default because the management list endpoint omits them. Explicit replacement overwrites the entire description; an empty replacement clears it.
- Prices use exact integer minor units and the currency's precision. Every variant save preserves the full set of currency entries. A blank sale price clears the sale; a specified sale must be lower than the regular price. Initial product prices must be positive.
- Stock quantities are nonnegative whole units up to 2,147,483,647. Untracked stock is different from a tracked quantity of zero. Hostinger owns stock; the application does not maintain balances, reservations, warehouses, or order synchronization.

## Save failures and concurrency

The server reloads the product/variants immediately before a mutation and compares them with the version opened by the administrator. A detected change is rejected until the administrator reloads. Successful writes are read back before the interface reports completion.

The provider exposes no conditional-write contract verified by this implementation. A stock/order update can still occur between the read and write. Description changes are not detectable in summaries. This is basic stock administration with a documented remaining race; it is not an atomic warehouse ledger or reservation system.

Creation requests have unique durable receipts in PostgreSQL. Repeating a successful request returns its existing product ID. Pending or uncertain requests require inspection of the product list and Hostinger before starting a new creation. If a server restarts after Hostinger accepted creation but before the receipt is completed, the receipt remains pending. An operator must reconcile that record; do not delete it and blindly retry.

Provider requests have bounded timeouts and no automatic mutation retries. HTTP 429 responses show Retry-After when available; wait before manually retrying. Failed or lost write responses can mean that Hostinger accepted the change: reload before retrying. Management secrets and raw provider errors are not returned to browsers.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

The database integration test is skipped by default. To run it, create a disposable PostgreSQL database named exactly `issu5_test`, apply migrations to it, and supply its connection variables with `ADMIN_TEST_DATABASE=1` when running `npm test`. The test truncates only that explicitly opted-in database's admin/category tables. All Hostinger writes in tests are mocked. Never point it at application data.

Browser verification used a disposable database for category writes and read-only access to the configured Hostinger store. Live product creation, price changes, and stock changes were not performed.
