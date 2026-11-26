# ISSU-2: Connect local PostgreSQL and Hostinger Ecommerce

## Problem

The JM International Exports starter website had no application connection to its local PostgreSQL database or Hostinger Ecommerce store. The project needs a private, verifiable connection foundation before building business features.

## Delivered

- Verified access to the Hostinger store, JM International Export, using a private API token and an explicit store ID.
- Added server-only Hostinger access and a reusable PostgreSQL connection pool.
- Started local PostgreSQL, corrected database bootstrap credential handling, and verified the application database connection.
- Added private configuration templates, a command to check both connections, focused tests, and setup documentation.
- Kept the temporary storefront address configurable as `https://jm-store.codeken.app`.

## Data responsibilities

PostgreSQL supports custom application operations and future inventory features. Hostinger Ecommerce provides order taking and payments. This issue establishes the connections; it does not yet synchronize these systems.

## Acceptance and validation

- Both connections passed live read-only checks.
- Store-selection, credential/error handling, lint, and type checks passed.
- Production build passed using Next.js's alternative webpack builder; the default builder remains restricted by local process-port permissions.
- Both Compose configurations and diff whitespace checks passed.

## Closure

Completed at the user's request on 2026-11-26. Product catalogue, cart, checkout UI, order/payment synchronization, inventory workflows, and custom business features are future requirements. The existing frontend container was not rebuilt/recreated for this foundation. No remote store data was modified.
