# ISSU-2: Add verified PostgreSQL and Hostinger connection foundation

The frontend foundation could not access local application data or identify the configured Hostinger Ecommerce store. Add server-only PostgreSQL and Hostinger clients and a read-only connection check that verifies both services independently.

## Changes

- Add a BaseApi-backed Hostinger provider with explicit store selection, validated paginated responses, bearer authentication, a fixed official API origin, an application User-Agent, timeouts, disabled redirects, and sanitized HTTP errors.
- Add a lazy cached PostgreSQL pool with connection/query timeouts and a read-only verification query.
- Add `check:integrations` with explicit environment-file loading, a host address override, independent status reporting, failure exit codes, and pool cleanup.
- Add PostgreSQL readiness and make bootstrap use configured credentials, an explicit connection database, and SQL error handling while preserving existing databases.
- Update environment templates, lock dependencies, document setup, and close central ISSU-2 tracking. Real credentials remain in ignored local files.

## Validation

From `apps/frontend`:

```sh
npm run lint
npm run typecheck
node --conditions=react-server --import tsx --test tests/integrations.test.ts
npm run check:integrations -- --env-file ../../env_files/.env.frontend --pg-host 127.0.0.1
npx next build --webpack
node scripts/prepare-standalone.mjs
```

All passed. Three contract tests cover explicit store selection across pagination, removal of secret-bearing Axios error data, and missing configuration before requests. A missing-token CLI check also returned failure while independently reporting PostgreSQL connected.

Both local and development Compose configurations validated; PostgreSQL became healthy and bootstrap exited 0. `git diff --check` passed, and the populated environment file is excluded from Git.

## Limits and follow-up

The default Turbopack build cannot bind its local build-process port in this environment. The webpack production build and standalone preparation passed; the package build command is unchanged.

This PR establishes connections and does not add public integration endpoints, catalogue/cart/checkout UI, inventory tables, reservations, webhooks, or order/payment synchronization. The existing frontend container was not rebuilt/recreated; deploy these clients with their future server-side feature consumers. No remote store data was modified.
