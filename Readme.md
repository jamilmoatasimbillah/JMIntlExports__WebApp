# JM International Exports

## Frontend deployment package

Run `npm --prefix apps/frontend run package:deploy` to create `apps/frontend/output/jmintl-frontend-v<version>.zip`, using the version in the frontend's `package.json`. Upload it to compatible Node.js/Next.js hosting with build command `npm run build:hosting` and start command `npm start` (entry file `server.cjs`).

The [deployment guide](apps/frontend/wiki/deployment/README.md) covers storefront settings, private admin configuration, migrations, initial account creation, and preview checks. The source ZIP excludes private environments, dependencies, builds, and infrastructure. Packaging does not publish the application.

Infrastructure and Next.js frontend for JM International Exports. The frontend follows the Codeken LMS engineering conventions. The application includes a live Hostinger catalogue and hosted checkout, plus protected admin login, product/pricing/stock management, multi-picture uploads and customer galleries, explicit draft publication, and local storefront categories. Next.js server code handles private integration and MySQL access; no separate backend service is required.

## Quick start

Requires Node.js 22 or 24 and npm. From this repository:

```sh
cd apps/frontend
npm ci
cp -n .env.dist .env.local
npm run dev
```

Populate `.env.local` before starting: storefront shopping needs `HOSTINGER_SALES_CHANNEL_ID` and the HTTPS `HOSTINGER_STORE_URL` checkout return address. Admin operations additionally need the private Hostinger management token, explicit store ID, and MySQL settings. Follow the [connection guide](apps/frontend/wiki/integrations/README.md).

Open http://localhost:3000. Admin login is http://localhost:3000/admin/login; set `ADMIN_ORIGIN=http://localhost:3000` for this direct development address. Public checkout still returns to the configured HTTPS storefront domain.

## Admin and migration setup

The admin page has no default account. Start/configure MySQL, then run from `apps/frontend/` using the private configuration file:

```sh
npm run migration:status -- --env-file .env.local
npm run migration:run -- --env-file .env.local
npm run migration:check -- --env-file .env.local
npm run admin -- create --email admin@example.com --env-file .env.local
```

Replace the example email with your administrator address. Password entry is hidden. `migration:check` succeeds only when history is valid and no scripts are pending. Create future SQL scripts with `npm run migration:create -- add-product-notes`. MySQL DDL commits implicitly. A failed migration is marked for manual recovery; the manager refuses automatic replay. See [migration management](apps/frontend/wiki/migrations/README.md) for recovery rules and migration history checks, and [admin management](apps/frontend/wiki/admin/README.md) for login and account operations.

Connections currently use `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, and `MYSQL_PASSWORD`; setting `DATABASE_URL` alone has no effect. Production requires MySQL reachable from the hosted application, HTTPS, the exact `ADMIN_ORIGIN`, applied migrations, and a provisioned account. Uploading the ZIP does not perform that setup.

## Docker setup

Requires Docker Engine and Docker Compose. Create the local environment files if they do not already exist:

```sh
cp -n .env.dist .env
mkdir -p env_files
cp -n env_files_dist/.env.* env_files/
```

The default `.env.dist` uses:

```dotenv
COMPOSE_PROJECT_NAME=jmintl
COMPOSE_ENV=development
BUILD_TARGET=development
APPS_PATH=./apps
```

`APPS_PATH` is relative to the infrastructure repository and defaults to the checked-in `apps/` folder. Both frontend build context and source mounts use it. `COMPOSE_ENV` selects `development` or `local`; local mode uses `BUILD_TARGET` to choose the Dockerfile stage.

Validate and start only the frontend and proxy:

```sh
docker compose config --quiet
docker compose up --build -d frontend nginx
```

Open http://localhost:7880 (admin: http://localhost:7880/admin/login). Set `ADMIN_ORIGIN=http://localhost:7880` in `env_files/.env.frontend` when using this proxy. Direct development and proxy access have different origins; use the configured one for admin writes. Source changes under `src/` and `public/` are mounted into development containers. Rebuild the image after dependency or configuration changes.

For the production image locally:

```sh
COMPOSE_ENV=local BUILD_TARGET=production docker compose up --build -d frontend nginx
```

The production stage runs Next.js standalone output on port 3000 as the non-root `node` user. Production source is built into the image; rebuild to deploy changes. Nginx uses the Compose `frontend` service alias. The local proxy supports HTTP development traffic and is not a public production TLS configuration. Production-mode admin sessions require HTTPS because their cookies are Secure; use development mode for the documented plain-HTTP admin preview.

Stop just the frontend and proxy:

```sh
docker compose stop frontend nginx
```

## Existing infrastructure

MySQL 8.4 is the primary application database for the catalogue, admin sessions, inventory and order/refund history. RabbitMQ and Adminer remain optional. The frontend Compose service waits for a healthy MySQL server. Start it before applying migrations:

```sh
docker compose up -d mysql
```

Set matching database/user/password values in `env_files/.env.mysql` and `env_files/.env.frontend`; use a distinct root password. MySQL creates the application database/user on first initialization. Existing initialized volumes retain their credentials. Existing PostgreSQL users must follow the [data transfer and cutover guide](apps/frontend/wiki/migrations/mysql-transition.md) before starting the new application. PostgreSQL data is retained in `.data/postgres` and is never read as a MySQL data directory.

When running migration/account commands on the host with the Compose configuration, use `--env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1` from `apps/frontend/`. The application container itself uses `MYSQL_HOST=mysql`.

Existing backend and WebSocket proxy routes are reserved and have no running upstream services.

| Component | Address |
| --- | --- |
| Nginx / frontend | http://localhost:7880 |
| Direct Next.js development | http://localhost:3000 |
| MySQL, when started | localhost:3306 |
| RabbitMQ, when started | localhost:5672 |
| RabbitMQ management, when started | http://localhost:15672 |
| Adminer, when started | http://localhost:5050 |

The pre-existing `deployment/nginx/secure/` and `not-secured/` files contain reference-project hosts, upstreams, and certificate paths. They are not selected by either current Compose mode. Configure the real deployment domain and TLS in a future deployment requirement.

## Structure and rules

```text
.specs/                       # Central issue tracker for infra and frontend
.agent/frontend/              # Shared engineering guidelines (submodule)
AGENTS.md                     # Project-specific rules and tracking override
apps/frontend/
  .agent/                     # LMS-derived mappings for this application
  src/app/                    # Thin App Router routes and views
  src/features/               # Domain components and behavior
  src/shared/api/             # BaseApi and public/private Hostinger providers
  src/shared/auth/            # Server-validated admin sessions and password hashing
  src/shared/database/        # MySQL, categories, and migration manager
  migrations/                 # Numbered MySQL schema migrations
  legacy-postgres/            # Original PostgreSQL SQL for audit/transfer
  scripts/                    # Migration and admin operator commands
  src/shared/ui/              # Atoms, molecules, organisms, hooks, lib
  wiki/                       # Durable frontend documentation
docker/                       # Shared Compose definitions
deployment/                   # Nginx configuration
env_files_dist/               # Committed environment examples
env_files/                    # Ignored local environment files
```

Frontend dependencies match the reference LMS core stack: Next.js, React, strict TypeScript, Tailwind CSS 4, axios, react-hook-form, Zod, and Iconify. Only npm's `package-lock.json` is used. LMS-specific authentication, organization switching, multi-app routing, and KaTeX are excluded. This application has its own database-backed admin sessions.

Use `@/` imports, feature/shared layering, and React state or Context. Forms use react-hook-form and Zod. HTTP providers extend BaseApi in `shared/api/`; private management requests stay on the server, and public shopping uses the sales-channel API without management credentials. See `apps/frontend/AGENTS.md` and `apps/frontend/wiki/README.md`.

## Validation

From `apps/frontend/`:

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

`npm run build` prepares standalone output including public assets and compiled styles. `npm start` and the production container both run the standalone server. The default port is 3000; set `PORT` to change it.

## Issue tracking

All infrastructure and frontend requirements live under the root `.specs/`. Start at [.specs/index.md](.specs/index.md). ISSU-1 covers the foundation, ISSU-2 connections, ISSU-3 storefront/checkout, ISSU-4 deployment packaging, and ISSU-5 admin catalogue and migration operations. Do not create a second tracker inside the frontend.
