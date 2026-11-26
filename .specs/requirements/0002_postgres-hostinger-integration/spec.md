# ISSU-2: PostgreSQL and Hostinger ecommerce integration

## Outcome

Connect JM International Exports to PostgreSQL and the user's Hostinger ecommerce store. The user requested an assessment of the required details and API credentials before integration.

## Starting evidence

- Compose already defines PostgreSQL 16, persistent storage, port 5432, and a database bootstrap service. Configuration is present; runtime connectivity has not been verified for this issue.
- Bootstrap SQL names `jmintl_backend_db` and `jmintl_ws_relayer_db`; no application database connection exists in the frontend foundation.
- Hostinger's current official documentation provides ecommerce API endpoints and a Custom sales channel for custom frontends. WordPress/WooCommerce uses its own integration credentials.

## Confirmed direction

- Temporary store URL: `https://jm-store.codeken.app`; keep it configurable for a later domain change.
- Use the project's local PostgreSQL.
- PostgreSQL supports application operations, custom business features, and potential inventory management. Hostinger Ecommerce provides its commerce backend, order taking, and payments.
- API credential variable: `HOSTINGER_API_TOKEN`, server-side only.
- Domain variable: `HOSTINGER_STORE_URL`; this storefront address is not the Hostinger API base URL or a store identifier.

## Future feature decisions

Detailed inventory ownership, reservations, order/payment synchronization, and custom feature schema belong to future requirements. Authenticated discovery and the connection foundation are complete.

## Boundaries

Keep all tracking at infrastructure level. Preserve existing services. Do not invent a database schema or synchronization contract before the required decisions. Keep database and API secrets server-side and out of version control. The connection foundation verifies read-only Hostinger access and runs a database connectivity query. Do not change remote store data or introduce inventory/order synchronization in this step.

## Connection foundation

Authenticated discovery identified one accessible store, `JM International Export`, ID `store_01M7B2W82FDDS8SQN3D5DB0399`. Pin this ID explicitly in environment configuration rather than assuming the storefront domain is an API identifier. Add server-only read-only Hostinger and pooled PostgreSQL access in the existing Next.js application, plus a local verification command. Use the existing `jmintl_backend_db` database. No public integration endpoint or browser access to credentials.

## Closure

Completed at the user's request on 2026-11-26. This issue delivers the verified connection foundation. Product catalogue, cart, checkout UI, order/payment synchronization, inventory workflows, and custom business features are deferred to future issues. The existing frontend container has not been rebuilt with these clients.
