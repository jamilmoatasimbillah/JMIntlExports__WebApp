# Requirements

- R1: Track ISSU-2 in the central infrastructure tracker with all five lifecycle files.
- R2: Confirm the Hostinger ecommerce product and target store before choosing authentication and endpoints.
- R3: Confirm database destination, connection settings, and required data before implementing persistence.
- R4: Explain the appropriate API credential setup and use ignored local environment files for secrets; never expose secrets to client code or commit them.
- R5: Implement the agreed database connection and ecommerce operations after discovery; keep shared-record ownership and sync direction explicit.
- R6: Verify database connectivity and the agreed Hostinger operations without unintended changes to live store data.
- R7: For implementation, run lint, type checking, production build, and `git diff --check`; record runtime limitations accurately.

R5–R7 are satisfied for the connection foundation described below. Catalogue UI, checkout UI, and inventory/order synchronization require their detailed contracts before implementation.

## Confirmed configuration

- Use local PostgreSQL for application data and custom operations; Hostinger handles commerce orders and payments.
- Reserve `HOSTINGER_API_TOKEN` for server-only authentication and `HOSTINGER_STORE_URL=https://jm-store.codeken.app` for the replaceable storefront address.
- Provide these names in both frontend environment templates and add missing entries to the ignored Compose environment file without replacing existing settings.

## Connection foundation acceptance

- R8: A server-only `HostingerApi` extends the project's shared `BaseApi`; use the official fixed HTTPS API origin, bearer authentication, an application User-Agent, bounded timeout, no redirects, and sanitized errors. Provide a read-only store listing operation with response validation.
- R9: Require an explicit `HOSTINGER_STORE_ID` and verify it belongs to the authenticated account; never select the first store implicitly.
- R10: Provide a lazy, reusable PostgreSQL pool using server-only `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, and `PGPASSWORD`; connection verification runs only `SELECT` and closes the pool in the CLI.
- R11: Make bootstrap use the configured PostgreSQL credentials and readiness, fail on SQL errors, and preserve existing databases.
- R12: Provide a CLI connection check that loads an explicitly selected env file, never logs credentials/raw HTTP errors, returns nonzero for failure, and checks both integrations independently. Document host versus container database addresses.
- R13: Verify read-only Hostinger access and local database connectivity. Inventory tables, stock reservations, webhooks, and checkout UI remain outside this connection foundation.
