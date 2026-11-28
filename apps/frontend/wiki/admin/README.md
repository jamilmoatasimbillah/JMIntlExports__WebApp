# Admin management (ISSU-5)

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

## Account management

Before provisioning accounts, configure PostgreSQL and apply the schema using the separate [migration management guide](../migrations/README.md). Migration execution does not create an administrator account. Account commands need the source package, installed dependencies, and access to that same database; the HTTP runtime uses standalone output.

Run account commands from `apps/frontend/` with Node.js 22 or 24. For local host commands using the Compose environment:

```sh
npm run admin -- create --email admin@example.com --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run admin -- reset --email admin@example.com --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run admin -- cleanup --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
```

For direct Next.js configuration, use `--env-file .env.local` and omit the host override. Existing process environment variables take precedence over loaded file values; `--pg-host` explicitly overrides either source.

On a deployed server, supply its database environment and omit the local env-file and host override:

```sh
npm run admin -- create --email admin@example.com
npm run admin -- reset --email admin@example.com
npm run admin -- cleanup
```

Replace the example email with the intended administrator address. Run `create` only for a new account; it refuses duplicate emails. Creation and reset prompt twice for a hidden password of 12–256 characters. Never put passwords in command arguments or files. `reset` requires an existing account and revokes all its sessions in the same transaction.

`cleanup` removes expired sessions and login-attempt records older than one day; run it as an operator as needed. Creation receipts intentionally survive cleanup to prevent accidental duplicate product creation. The `admin migrate` compatibility alias is documented with the [migration commands](../migrations/README.md#commands).

A local workstation database is not automatically reachable from a hosted application. Complete database setup before using admin access. No production accounts are provisioned by source packaging or application startup.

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
