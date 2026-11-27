# JM International Exports

## Frontend deployment package

Run `npm --prefix apps/frontend run package:deploy` to create `apps/frontend/output/jmintl-frontend-v<version>.zip`, using the version in the frontend's `package.json`. Upload it to compatible Node.js/Next.js hosting with build command `npm run build:hosting` and start command `npm start` (entry file `server.cjs`).

The [deployment guide](apps/frontend/wiki/deployment/README.md) includes the two required public store settings and preview checks. The source ZIP excludes private environments, dependencies, builds, and infrastructure. Packaging does not publish the application.

Infrastructure and Next.js frontend for JM International Exports. The frontend follows the Codeken LMS engineering conventions. No backend or ecommerce integration is implemented; Hostinger will be connected in a later issue.

## Quick start

Requires Node.js 22 or 24 and npm. From this repository:

```sh
cd apps/frontend
npm ci
npm run dev
```

Open http://localhost:3000. The starter makes no backend requests and needs no application environment variables.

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

Open http://localhost:7880. Source changes under `src/` and `public/` are mounted into development containers. Rebuild the image after dependency or configuration changes.

For the production image locally:

```sh
COMPOSE_ENV=local BUILD_TARGET=production docker compose up --build -d frontend nginx
```

The production stage runs Next.js standalone output on port 3000 as the non-root `node` user. Production source is built into the image; rebuild to deploy changes. Nginx uses the Compose `frontend` service alias. The local proxy supports HTTP development traffic and is not a public production TLS configuration.

Stop just the frontend and proxy:

```sh
docker compose stop frontend nginx
```

## Existing infrastructure

The existing PostgreSQL, database bootstrap, RabbitMQ, and pgAdmin definitions remain available. They are not dependencies of the frontend. `docker compose up --build -d` starts all enabled services, including these tools; use the named frontend/proxy command above for the current scope. Existing backend and WebSocket proxy routes are reserved and have no running upstream services.

| Component | Address |
| --- | --- |
| Nginx / frontend | http://localhost:7880 |
| Direct Next.js development | http://localhost:3000 |
| PostgreSQL, when started | localhost:5432 |
| RabbitMQ, when started | localhost:5672 |
| RabbitMQ management, when started | http://localhost:15672 |
| pgAdmin, when started | http://localhost:5050 |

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
  src/shared/api/             # Future BaseApi and domain providers
  src/shared/ui/              # Atoms, molecules, organisms, hooks, lib
  wiki/                       # Durable frontend documentation
docker/                       # Shared Compose definitions
deployment/                   # Nginx and existing database bootstrap
env_files_dist/               # Committed environment examples
env_files/                    # Ignored local environment files
```

Frontend dependencies match the reference LMS core stack: Next.js, React, strict TypeScript, Tailwind CSS 4, axios, react-hook-form, Zod, and Iconify. Only npm's `package-lock.json` is used. Domain-specific LMS code, auth, multi-app routing, and KaTeX are excluded.

Use `@/` imports, feature/shared layering, and React state or Context. Forms use react-hook-form and Zod. Future HTTP work uses domain providers in `shared/api/`; no speculative API or auth contract is included. See `apps/frontend/AGENTS.md` and `apps/frontend/wiki/README.md`.

## Validation

From `apps/frontend/`:

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

`npm run build` prepares standalone output including public assets and compiled styles. `npm start` and the production container both run the standalone server. The default port is 3000; set `PORT` to change it.

## Issue tracking

All infrastructure and frontend requirements live under the root `.specs/`. Start at [.specs/index.md](.specs/index.md). ISSU-1 covers this foundation. Do not create a second tracker inside the frontend.
