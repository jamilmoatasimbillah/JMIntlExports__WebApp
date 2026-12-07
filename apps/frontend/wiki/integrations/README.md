# MySQL and Hostinger connections

MySQL owns admin accounts/sessions, the local catalogue/categories/images, inventory ledger, order/refund history, migration history, drafts and durable receipts. Hostinger provides the synchronized commerce representation. Hostinger Ecommerce supplies commerce order taking and payments. The application includes server-only management clients, public storefront integration, and a read-only connection verification command. The [storefront](../storefront/README.md) uses Hostinger’s public v2 API for product listing and quick checkout; authenticated order observations and local inventory decisions are persisted locally.

## Configuration

For Compose, put credentials in the ignored infrastructure file `env_files/.env.frontend`, following `env_files_dist/.env.frontend`. For direct Next.js execution, copy `.env.dist` to `.env.local` inside `apps/frontend` and populate it there. Never place private credentials in `NEXT_PUBLIC_*` variables.

| Variable | Meaning |
| --- | --- |
| `ADMIN_ORIGIN` | Exact browser origin for admin requests: direct development `http://localhost:3000`, Compose proxy `http://localhost:7880`, or the deployed HTTPS origin |
| `HOSTINGER_API_TOKEN` | Private Hostinger API bearer token |
| `HOSTINGER_STORE_ID` | Explicit store ID verified against the authenticated account |
| `HOSTINGER_STORE_URL` | HTTPS storefront origin used for checkout success/cancel callbacks, currently `https://jm-store.codeken.app` |
| `HOSTINGER_SALES_CHANNEL_ID` | Public custom sales channel ID for storefront catalog and checkout |
| `MYSQL_HOST` | `mysql` inside Compose; `127.0.0.1` when running on the host |
| `MYSQL_PORT` | Local published MySQL port, `3306` |
| `MYSQL_DATABASE` | `jmintl_backend_db`, created on first MySQL initialization |
| `MYSQL_USER`, `MYSQL_PASSWORD` | Credentials matching the local MySQL service |
| `MYSQL_SERVER_PUBLIC_KEY` | Optional trusted RSA public key PEM for non-TLS `caching_sha2_password` authentication; accepts actual line breaks or literal `\n` |

The checked-in password is a local development example. Existing MySQL data keeps its initialized credentials when environment files change.

## Supplying database settings

The application and operator commands require separate MYSQL settings; a single `DATABASE_URL=mysql://...` is not read by the current connection configuration. Put these in the ignored file selected by `--env-file`, or set them in the hosted application's server environment:

```dotenv
MYSQL_HOST=your-mysql-host
MYSQL_PORT=3306
MYSQL_DATABASE=jmintl_backend_db
MYSQL_USER=your-database-user
MYSQL_PASSWORD=your-database-password
```

Replace all placeholders with your database's settings. Use the host/port provided by your MySQL service for remote hosting; `127.0.0.1` on Hostinger refers to that host, not your workstation. The local `mysql` hostname resolves only on the Compose network. Keep passwords out of committed files, shell arguments, and browser-visible settings.

With mysql2 3.26+, initial `caching_sha2_password` authentication over a connection without TLS refuses automatic RSA key retrieval. For this connection mode, obtain the server’s public key through a trusted DBA or local container channel and set `MYSQL_SERVER_PUBLIC_KEY` in the private server environment. A DBA can supply the configured server key; for local Compose, copy `/var/lib/mysql/public_key.pem` from your own MySQL container using `docker cp`. Never copy the private key or trust a key fetched from an unauthenticated database connection. Keep the pin current when the server key rotates; an authentication cache hit can otherwise hide a missing pin until a server restart. The pin protects password exchange; it does not encrypt query traffic or provide TLS. This adapter does not currently expose TLS configuration. Do not enable `allowPublicKeyRetrieval` to bypass the failure. MariaDB/native-password deployments do not require this optional RSA setting.

The hosted application needs a reachable compatible MySQL server. Verify the hosting provider's database hostname, port, credentials and transport requirements before enabling the application.

## Start and verify

From the infrastructure root, start the database:

```sh
docker compose up -d mysql
```

Compose waits for MySQL readiness before starting the frontend. The official image creates the configured application database/user on first initialization. No relayer service is enabled.

From `apps/frontend`, verify using the ignored Compose environment with a host address override:

```sh
npm run check:integrations -- --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
```

For direct Next.js configuration:

```sh
npm run check:integrations -- --env-file .env.local
```

The command uses the actual server-only providers, checks accessible stores and the configured store ID, executes `SELECT 1` in MySQL, prints only connection status, closes its pool, and exits nonzero on failure. Existing process environment variables take precedence over file values; `--mysql-host` explicitly overrides either. The check command requires development dependencies and is intended for a host checkout or development container.

After changing Compose environment values, recreate the frontend container to load them. Rebuild its image after dependency changes. Next.js uses these secrets at runtime; production builds do not require credentials or a live database.

## Apply application migrations and provision admin

The connectivity check only verifies access; it does not create tables or an administrator. From `apps/frontend/`, using the Compose environment from the host:

```sh
npm run migration:status -- --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
npm run migration:run -- --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
npm run migration:check -- --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
npm run admin -- create --email admin@example.com --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
```

For `.env.local`, use `--env-file .env.local` and omit the host override. Replace the example email with your administrator address; enter the password in the hidden terminal prompts. Log in at `/admin/login` on the configured `ADMIN_ORIGIN`. See [migration management](../migrations/README.md) for generation, checksums, legacy adoption, and rollback limits; see [admin management](../admin/README.md) for login, account creation, and password reset.

## Server implementation

`shared/api/hostinger.api.ts` extends `shared/api/_base.api.ts`. Axios is contained in BaseApi. Requests use the fixed official `https://developers.hostinger.com` API origin, bearer authentication, an application User-Agent, no redirects, and a 15-second timeout. HTTP errors discard request headers and response bodies before propagating. Store responses are validated with Zod. No retries are applied automatically.

`shared/database/mysql.ts` lazily creates a reusable pool with bounded connections, connection timeouts, and query timeouts. Import it only from server code. Application queries must use parameterized SQL. The public storefront provider also extends BaseApi but supplies no management token. It calls the official public v2 origin directly for browser checkout; see the storefront guide. No proxy API routes are required.

## Remaining business decisions

MySQL is the catalogue and inventory authority. Authenticated provider observations and explicit admin confirmation control reconciliation and allocation; see the catalogue operating guide. Do not treat an order as paid based on client input or decrement stock without an agreed transaction/idempotency model.

Official references: [Hostinger API authentication](https://docs.hostinger.com/api-reference/overview), [store listing](https://docs.hostinger.com/api-reference/endpoints/ecommerce/stores/get-stores), and [MySQL2 pooled connections](https://sidorares.github.io/node-mysql2/docs/examples/connections/create-pool).

See [MySQL transition](../migrations/mysql-transition.md) for source-preserving data transfer. The `pg` dependency is used only by that offline command, never by the application.

MariaDB 11.8 is also supported through the MySQL-compatible connection. The migration runner detects the server engine; use `migration:diagnose` to distinguish connectivity from a failed schema migration. See [MariaDB recovery](../migrations/README.md#mariadb-and-initial-failure-recovery).

## Short cloud idle connections in local development

The application pool retires idle sessions after 10 seconds with maxIdle below the connection limit. This accommodates the observed Hostinger 20-second idle timeout. Connection failures log a safe error code without credentials. UTC initialization completes before the application receives a client; failure destroys that session.

React development debugging must never traverse mysql2 native driver objects. The adapter uses callback-native driver operations wrapped in application promises and native private fields; only opaque clients and query rows are resolved. Retain this boundary when changing the pool. Read-only storefront/admin requests should not emit the driver's non-promise Query.then warning.
