# ISSU-6: Independent catalogue, inventory and order administration

Administrators can maintain PostgreSQL-owned products, packaged SKUs, galleries and inventory, while Hostinger holds automatically provisioned physical checkout products. Customers choose a variant and pay through Hostinger regardless of current stock; explicit admin confirmation then allocates local stock. Order details expose separate payment/fulfillment/decision states, event history and conditional external-refund tracking.

## Changes

- Introduce the independent catalogue/inventory schema, immutable reasoned movements, permanent store-bound mappings, reconciliation baselines and durable provisioning/image-copy receipts.
- Automatically create one physical product per variant using `{product_name} - {variant_name}`. Persist local changes first, reuse confirmed receipts and expose uncertain/incomplete recovery states.
- Improve shared admin tables, responsive navigation, product/variant forms and multi-image selection, review, upload and saved-gallery management.
- Resolve storefront local SKU IDs on the server, retain fresh identity/publication/price/payment checks and support the final payment-first policy without a stock checkout gate.
- Add amount-aware settlement/readiness, audited explicit confirmation/rejection and exactly-once inventory allocation. Insufficient local stock blocks confirmation, not payment-first ordering.
- Add authenticated order details, operational snapshots, immutable provenance-aware event history, fresh-only customer/address display and safe cached-provider failure states.
- Add transactional refund-follow-up updates with exact amounts, reason/evidence, revision checks and durable replay receipts. Keep manual progress separate from provider observations and inventory.
- Refine order details with compact status/freshness display, conditional active refund attention, terminal history disclosures, focused native/mobile dialog, relevant fields, dirty protection and fresh-provider reload recovery.
- Add migrations 0004–0011 and update central requirements plus admin/integration/migration operating guidance. Applied migrations remain unchanged.

## Validation

Run from `apps/frontend/`:

```sh
npm run lint
npm run typecheck
npm test
npm run test:ui
npm run build
```

Also run `git diff --check` from the repository root. Latest implementation checkpoint `9b0efa1`: lint, strict types, 34 default tests and 12 UI tests passed; six opt-in database suites were skipped in the default run. Production build and standalone preparation passed. Separate isolated PostgreSQL/provider-fixture suites exercised migrations/upgrades, catalogue/ledger/mapping integrity, synchronization recovery, order decisions, refund concurrency/replay, timeline deduplication, store isolation and privacy during implementation. See [progress.md](progress.md) for per-checkpoint evidence.

Local browser checks covered the reported payment/creation states and final order/refund layout at 360/768/1440 widths, partial-refund fields, validation focus, dirty-discard behavior, dialog dismissal/focus restoration and fresh-provider reload. No real refund update, order decision or payment was submitted during the order-details verification. Approved local schema/setup/synchronization changes and readbacks are documented in progress.md; this is not a claim that all integration work was read-only.

## Release and known limits

- Configure the existing PostgreSQL, admin origin and private Hostinger integration settings. Apply migrations through `0011_order_history_refund_followup.sql` using the checksummed migration manager before serving the new code. The local app is migrated; production rollout remains separate.
- Existing mapped physical products require the payment-first provider policy (`manage_inventory=false`) while retaining their quantity mirrors. Existing published Kaju mappings were activated/read back locally; do not assume another environment has been configured.
- Hostinger category creation/rename is provider-blocked. No invented category endpoint or synthesized association is implemented.
- Refund status updates do not transfer funds, cancel/fulfill orders, send customer messages, reverse allocations or restock goods. Actual refund execution remains external; stock corrections require explicit inventory adjustments.
- Remote image deletion/reordering is unsupported. Local galleries remain authoritative and uncertain copies require review.
- Reconciliation is request-driven and bounded to 200 orders; no background worker or verified incremental integration is included. Provider writes are not atomic with PostgreSQL, and atomic provider last-unit enforcement is not established. The current checkout intentionally accepts payment before stock confirmation.
- Actual 200% zoom, screen-reader coverage and the remaining revised image-picker end-to-end check are deferred. Final ordinary/terminal/refund error states are fixture/UI tested rather than created by mutating real orders.
- Broader storefront redesign, warehouse/bulk packing/reservations, new roles and production deployment are outside this closure.

ISSU-6 is completed at the user's request on 2026-11-29 with these explicit limits. This file is a repository handoff description; it does not create or publish a remote pull request.
