# ISSU-6: Admin experience improvements

## Outcome

Make the existing JM International Exports administration area easier to navigate, scan, compare, and update. Replace oversized record cards with consistent operational tables, separate live catalogue work from private drafts and publication recovery, and organize editors around clearly scoped saves. Also persist variant stock availability in the existing application backend and enforce a fresh server-side availability check before opening checkout.

Status: Implemented across the stock, admin table, and product form/image checkpoints. Automated checks and isolated database tests passed; final image-picker browser verification, 200% zoom, and assistive-technology coverage remain unverified. Production release is separate.

## Existing application

ISSU-5 delivered application-owned admin login, protected routes, product search/status filtering/pagination, private local drafts, explicit publication, picture recovery, product editing, variant prices/stock, and flat categories. Current product and category lists render individual cards; variant details can make product rows arbitrarily tall. Private drafts are rendered above the live list from an unpaginated database query. List filters are held in component state.

These findings come from repository source inspection, not a running-screen or usability audit. No screenshots, live catalogue reads, or production mutations were performed for this plan.

## Scope

- A consistent admin shell with clear Products and Categories navigation, account controls, and responsive behavior.
- Separate Catalogue and Drafts & publication follow-up views within `/admin/products`.
- Compact product, draft, category, and read-only variant tables with appropriate columns, scoped counts, and recoverable states.
- Search/filter/pagination state that survives detail navigation and browser Back.
- Focused product, draft, category, pricing/stock, and picture workflows using existing management operations. Product forms use consistent main/supporting columns and section actions; image selection, review, upload, and saved galleries are distinct stages.
- Keyboard access, usable narrow-screen layouts, field-level validation, and explicit pending/saved/conflict feedback.
- PostgreSQL stock snapshots, a stock-availability API, and a server-mediated checkout entry point that rejects unavailable or insufficient stock.

## Ownership and compatibility

Keep Hostinger authoritative for live products, prices, and stock. PostgreSQL owns admin identities/sessions, local categories/memberships, drafts, and publication receipts, and now persists synchronized stock snapshots keyed by store and variant. These snapshots support display, diagnostics, and availability responses; they are not a separately editable stock ledger. Reuse existing server-only BaseApi providers, session checks, origin protection, currency conversion, revision checks, and publication recovery. Local private drafts and Hostinger products with status `draft` remain different entities.

Preserve existing routes, public catalogue browsing and hosted payment flow, picture limits, applied migrations, infrastructure, and the single admin role. Move storefront checkout initiation behind this application's server validation. Extend the existing Next.js server and PostgreSQL database; do not introduce a separate backend service. Do not add table dependencies unless existing tools demonstrably cannot meet the requirements.

## Proposed operator journeys

1. Find a live product by name/SKU and status, compare prices and stock, open its editor, then return to the same filtered page.
2. Switch to Drafts & publication follow-up, distinguish private work from already-live products needing picture review, and open the existing draft/recovery route.
3. Compare a product's variants in a table and open one variant's validated price/stock form. Save through the existing server operation and show refreshed values.
4. Find a category, edit its name/slug or confirm deletion, and retain the list context. Clearly identify membership counts as local assignment links.
5. Save product details, category assignments, and pictures independently with visible outcomes. Publish only from the draft workflow after explicit confirmation.
6. See stock availability for the selected option; out-of-stock options cannot start checkout. On Buy now, the server verifies current public visibility, purchasability, and variant quantity before requesting the existing hosted checkout.

## Stock enforcement follow-up

The user reports that all published products currently accept orders regardless of stock. Source inspection shows client-side checks for tracked inventory, but untracked variants are allowed up to 10,000 units, and quick checkout is called directly by the browser. No local stock persistence or application-server checkout gate exists. The live root cause remains unverified; check actual tracking flags and provider responses before claiming a confirmed diagnosis.

Persist stock per variant, not only per product, because options can have different quantities. Refresh from the owning provider on availability requests, after confirmed admin stock updates, and immediately before checkout. Zero tracked quantity blocks ordering. For physical goods in this issue, untracked or unknown quantity requires operator review and cannot start the application checkout; this intentionally tightens the existing unlimited-untracked behavior. Existing digital-product policy remains unchanged. Do not initialize unknown quantities to zero or to an invented positive amount.

A fresh preflight check is not an atomic reservation. Verify how hosted checkout enforces inventory during simultaneous last-unit purchases before claiming overselling is prevented. If the provider cannot enforce that guarantee, record the limitation and define a separate reservation/order lifecycle before making the application the inventory authority. Never decrement local stock on a checkout link or success return.

## Assumptions and boundaries

The priority includes catalogue administration and stock-aware ordering. Actual catalogue volume and operator device mix are unknown; use bounded pagination rather than assuming a small dataset. Preserve pricing/currency policies; physical checkout now requires verifiable tracked stock as described above. Do not invent low-stock thresholds, tax rules, shipping rules, or business KPIs.

Excluded: order/customer/payment administration, analytics dashboards, new roles, warehouse/ledger/reservation features, bulk edits, imports/exports, saved views, spreadsheet cell editing, variant creation/deletion, permanent product deletion, published-picture removal/reordering, production deployment, and live test writes. These require separate scope.

## Design basis

Apply the user-requested [ecommerce-development skill](/Users/ken/.codex/skills/ecommerce-development/SKILL.md) for commerce flows and integrity, and [data-table-design skill](/Users/ken/.codex/skills/data-table-design/SKILL.md) for pattern selection, anatomy, rendering, states, and accessibility. Detailed behavior and acceptance criteria are in [requirements.md](requirements.md); implementation sequencing is in [plan.md](plan.md).
