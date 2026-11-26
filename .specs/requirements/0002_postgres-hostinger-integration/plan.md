# Plan

1. Inspect existing PostgreSQL infrastructure and current official Hostinger ecommerce/API documentation.
2. Obtain store identity/type, database destination, deployment details, and desired data flow from the user.
3. Finalize the integration contract and credential variable names; provide ignored environment templates without real secrets.
4. Implement the smallest server-side connection and data operations that satisfy the confirmed scope, following applicable frontend guides before any frontend changes.
5. Verify connections and agreed operations, run required checks, and update tracking with evidence.

## Sources checked

- https://www.hostinger.com/support/how-to-add-a-sales-channel-in-hostinger-ecommerce/
- https://www.hostinger.com/support/10840865-what-is-hostinger-api/
- https://docs.hostinger.com/api-reference/endpoints/ecommerce
- https://woocommerce.com/document/woocommerce-rest-api/

## Credential setup

Add `HOSTINGER_API_TOKEN` and `HOSTINGER_STORE_URL` to `apps/frontend/.env.dist` (direct Next.js execution) and `env_files_dist/.env.frontend` (Compose). Prepare missing entries in ignored `env_files/.env.frontend` without reading or overwriting existing credentials. The server-only API/database connection foundation is implemented and verified.

## Connection implementation

- Introduce server-only `shared/api/_base.api.ts` and `hostinger.api.ts`, using axios only in BaseApi and Zod for store response validation. Authenticate against `https://developers.hostinger.com/api/ecommerce/v1/stores`. Set the application User-Agent: the initial default Python client received a non-JSON 403, while the named application client succeeded.
- Add server-only `shared/database/postgres.ts` using node-postgres with a small cached pool and bounded timeouts.
- Add a `check:integrations` CLI using tsx with React's server condition to exercise the actual providers. Load ignored env files using Node's environment-file support. Allow a host-only PGHOST override for checking from the host.
- Repair bootstrap credential wiring, add PostgreSQL health readiness, and start only the database/bootstrap services.
- Keep credentials in ignored files; populate verified store ID and missing PG connection settings from the local PostgreSQL env without exposing values. Document configuration and pending domain decisions.
- Validate lint/types/build, both Compose modes, real read-only checks, missing/invalid configuration and safe API error behavior.

## Final state

The connection foundation and its checks are complete. Close ISSU-2 at the user's request, generate `issue.md` and `pull-request.md`, and commit the delivered code and documentation together. Shopping/inventory features and container rollout with their server-side consumers are future work.
