# PostgreSQL and Hostinger connections

PostgreSQL stores admin accounts/sessions, local storefront categories/assignments, migration history, private product drafts/picture bytes, and publication receipts. Hostinger owns product metadata, prices, and basic available stock. Hostinger Ecommerce supplies commerce order taking and payments. The application includes server-only management clients, public storefront integration, and a read-only connection verification command. The [storefront](../storefront/README.md) uses Hostinger’s public v2 API for product listing and quick checkout; orders, payments, and inventory are not synchronized locally.

## Configuration

For Compose, put credentials in the ignored infrastructure file `env_files/.env.frontend`, following `env_files_dist/.env.frontend`. For direct Next.js execution, copy `.env.dist` to `.env.local` inside `apps/frontend` and populate it there. Never place private credentials in `NEXT_PUBLIC_*` variables.

| Variable | Meaning |
| --- | --- |
| `ADMIN_ORIGIN` | Exact browser origin for admin requests: direct development `http://localhost:3000`, Compose proxy `http://localhost:7880`, or the deployed HTTPS origin |
| `HOSTINGER_API_TOKEN` | Private Hostinger API bearer token |
| `HOSTINGER_STORE_ID` | Explicit store ID verified against the authenticated account |
| `HOSTINGER_STORE_URL` | HTTPS storefront origin used for checkout success/cancel callbacks, currently `https://jm-store.codeken.app` |
| `HOSTINGER_SALES_CHANNEL_ID` | Public custom sales channel ID for storefront catalog and checkout |
| `PGHOST` | `postgres` inside Compose; `127.0.0.1` when running on the host |
| `PGPORT` | Local published PostgreSQL port, `5432` |
| `PGDATABASE` | `jmintl_backend_db`, created idempotently by bootstrap |
| `PGUSER`, `PGPASSWORD` | Credentials matching the local PostgreSQL service |

The checked-in password is a local development example. Existing PostgreSQL data keeps its initialized credentials when environment files change.

## Supplying database settings

The application and operator commands require separate PG settings; a single `DATABASE_URL=postgresql://...` is not read by the current connection configuration. Put these in the ignored file selected by `--env-file`, or set them in the hosted application's server environment:

```dotenv
PGHOST=your-postgresql-host
PGPORT=5432
PGDATABASE=jmintl_backend_db
PGUSER=your-database-user
PGPASSWORD=your-database-password
```

Replace all placeholders with your database's settings. Use the host/port provided by your PostgreSQL service for remote hosting; `127.0.0.1` on Hostinger refers to that host, not your workstation. The local `postgres` hostname resolves only on the Compose network. Keep passwords out of committed files, shell arguments, and browser-visible settings.

Hostinger managed hosting's native MySQL database does not satisfy this application's PostgreSQL connection. Use externally hosted PostgreSQL or a PostgreSQL instance on a VPS reachable by the application. See [Hostinger database support](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/). Database reachability, credentials, and any provider-required transport configuration must be verified before enabling admin access.

## Start and verify

From the infrastructure root, start only the database and bootstrap:

```sh
docker compose up -d postgres postgres-bootstrap
docker compose wait postgres-bootstrap
```

Bootstrap waits for database readiness, uses configured credentials, and fails on SQL errors. It preserves existing databases. The relayer database remains part of the existing bootstrap; no relayer service is enabled.

From `apps/frontend`, verify using the ignored Compose environment with a host address override:

```sh
npm run check:integrations -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
```

For direct Next.js configuration:

```sh
npm run check:integrations -- --env-file .env.local
```

The command uses the actual server-only providers, checks accessible stores and the configured store ID, executes `SELECT 1` in PostgreSQL, prints only connection status, closes its pool, and exits nonzero on failure. Existing process environment variables take precedence over file values; `--pg-host` explicitly overrides either. The check command requires development dependencies and is intended for a host checkout or development container.

After changing Compose environment values, recreate the frontend container to load them. Rebuild its image after dependency changes. Next.js uses these secrets at runtime; production builds do not require credentials or a live database.

## Apply application migrations and provision admin

The connectivity check only verifies access; it does not create tables or an administrator. From `apps/frontend/`, using the Compose environment from the host:

```sh
npm run migration:status -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run migration:run -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run migration:check -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npm run admin -- create --email admin@example.com --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
```

For `.env.local`, use `--env-file .env.local` and omit the host override. Replace the example email with your administrator address; enter the password in the hidden terminal prompts. Log in at `/admin/login` on the configured `ADMIN_ORIGIN`. See [migration management](../migrations/README.md) for generation, checksums, legacy adoption, and rollback limits; see [admin management](../admin/README.md) for login, account creation, and password reset.

## Server implementation

`shared/api/hostinger.api.ts` extends `shared/api/_base.api.ts`. Axios is contained in BaseApi. Requests use the fixed official `https://developers.hostinger.com` API origin, bearer authentication, an application User-Agent, no redirects, and a 15-second timeout. HTTP errors discard request headers and response bodies before propagating. Store responses are validated with Zod. No retries are applied automatically.

`shared/database/postgres.ts` lazily creates a reusable pool with bounded connections, connection timeouts, and query timeouts. Import it only from server code. Application queries must use parameterized SQL. The public storefront provider also extends BaseApi but supplies no management token. It calls the official public v2 origin directly for browser checkout; see the storefront guide. No proxy API routes are required.

## Remaining business decisions

Basic stock ownership is established: Hostinger is authoritative and PostgreSQL has no competing stock balance. Define stock reservations, order/payment event handling, reconciliation, and custom feature tables before adding synchronization. Do not treat an order as paid based on client input or decrement stock without an agreed transaction/idempotency model.

Official references: [Hostinger API authentication](https://docs.hostinger.com/api-reference/overview), [store listing](https://docs.hostinger.com/api-reference/endpoints/ecommerce/stores/get-stores), and [node-postgres connections](https://node-postgres.com/features/connecting).
