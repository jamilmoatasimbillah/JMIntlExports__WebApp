# LMS platform

Docker Compose configuration for the LMS platform. It runs the LMS frontend, IAM service, LMS backend, PostgreSQL, RabbitMQ, Nginx, and pgAdmin as one local stack.

## Architecture

| Component | Compose service | Access |
| --- | --- | --- |
| Reverse proxy | `nginx` | `http://localhost:7880` |
| LMS frontend | `lms-frontend` | `/` via Nginx |
| Identity and access management | `iam-ms` | `/be/v1/iam/` via Nginx |
| LMS backend | `lms-backend` | `/be/v1/lms/` via Nginx |
| WebSocket relayer | `ws-relayer` | `/ws/v1/` via Nginx (currently disabled in Compose) |
| PostgreSQL 16 | `postgres` | `localhost:5432` |
| RabbitMQ | `rabbitmq` | `localhost:5672`; management UI at `http://localhost:15672` |
| pgAdmin | `pgadmin` | `http://localhost:5050` |

Nginx is configured in `deployment/nginx/local/app.conf`. In local and development modes it routes requests to the frontend and the internal services on the Compose network.

## Prerequisites

- Docker Engine with the Docker Compose plugin
- Application source directories for `lms-frontend`, `iam-ms`, and `lms-backend`
- Free local ports `7880`, `5432`, `5672`, `15672`, and `5050`

The Compose files resolve application build contexts from `APPS_PATH`. For an apps directory in this repository, use `APPS_PATH=./apps`; if the applications are checked out beside this repository, use `APPS_PATH=../apps`.

> The current Compose definition expects `lms-frontend` and `lms-backend` under `APPS_PATH`. Ensure those repositories are present before starting the full stack.

## Local setup

1. Create the local Compose configuration and environment-file directory:

   ```bash
   cp .env.dist .env
   cp -R env_files_dist env_files
   ```

2. Update `.env` for your checkout. For example, when the application repositories are under this repository's `apps/` directory:

   ```env
   COMPOSE_PROJECT_NAME=lms
   COMPOSE_ENV=local
   BUILD_TARGET=development
   APPS_PATH=./apps
   ```

   `COMPOSE_ENV` selects either `docker-compose.local.yaml` or `docker-compose.development.yaml`. `BUILD_TARGET` controls the Dockerfile stage used in local mode.

3. Configure the files in `env_files/`. At minimum, set non-development credentials and secrets before using a shared environment. The root Compose file currently loads:

   - `.env.postgres`
   - `.env.lms-frontend`
   - `.env.iam-ms`
   - `.env.lms-backend`

   A `lms-frontend` template is included in `env_files_dist`.

4. Validate the resolved configuration, then start the stack:

   ```bash
   docker compose config
   docker compose up --build
   ```

   To run it in the background, use `docker compose up --build -d`. Stop the stack with `docker compose down`.

## Database bootstrap

`postgres-bootstrap` waits for PostgreSQL and runs `deployment/postgres/bootstrap/create-databases.sql`. It creates these databases if they do not already exist:

- `iam_ms_db`
- `lms_backend_db`
- `ws_relayer_db`

PostgreSQL, RabbitMQ, pgAdmin, and selected service data are persisted in `.data/`.

## Development notes

Both local and development Compose variants bind-mount application source directories into their containers. This lets images built with a development target reflect source changes according to each application's own development command.

The WebSocket relayer is configured in Nginx and has an environment template, but its service is commented out in the current Compose files. Enable its service definitions before relying on `/ws/v1/`.

## Nginx configurations

| Directory | Intended use |
| --- | --- |
| `deployment/nginx/local/` | Local/development reverse proxy configuration |
| `deployment/nginx/not-secured/` | HTTP deployment configuration, including the ACME challenge path |
| `deployment/nginx/secure/` | HTTPS configuration and HTTP-to-HTTPS redirect |

The secure configuration references certificates under `/var/www/certbot/uat-api.funa.ai/`; adjust its server names and certificate paths for the target environment.

## Project layout

```text
docker-compose.yaml              # Top-level services, ports, and env files
docker-compose.local.yaml        # Local service extensions and bind mounts
docker-compose.development.yaml  # Development service extensions and bind mounts
docker/                           # Shared Compose definitions
deployment/nginx/                # Nginx configurations by environment
deployment/postgres/bootstrap/   # Database creation script
env_files_dist/                  # Environment-file templates
apps/                            # Application repositories (when APPS_PATH=./apps)
```
