# ISSU-6 tasks

Status: Completed at the user’s request on 2026-11-29. Delivered tasks are checked below; unchecked items are deferred verification, provider-blocked capability or separate release/future scope, not active work in this closed issue.

## Planning deliverable

- [x] Inspect current admin source and existing ISSU-5 boundaries.
- [x] Apply ecommerce-development and data-table-design guidance.
- [x] Populate spec.md and verifiable requirements.md.
- [x] Define implementation shape, affected files, and verification plan.
- [x] Create progress.md and todo.md; register ISSU-6 as Planned.
- [x] Finish documentation consistency/link checks and record available project check results.

## Application implementation — delivered

- [x] Refine product detail, new-product, and draft form arrangement under R35; record final visual verification limits.
- [x] Revamp image selection/review/upload/gallery flow under R36; add UI state coverage.

- [x] Read applicable installed Next.js guides; verify provider list completeness and publication receipt contracts.
- [x] Build shared semantic table UI and responsive admin navigation.
- [x] Implement catalogue/drafts views, validated URL state, independent error handling, and scoped pagination.
- [x] Add bounded local draft summaries with receipt-aware states and matching counts.
- [x] Convert categories to searchable, sortable, paginated rows with focused forms.
- [x] Add variant comparison and focused editor; retain exact currency and stock safeguards.
- [x] Reorganize detail sections, dirty-state warnings, independent saves, and picture/publication recovery feedback.
- [x] Add a forward-only variant stock snapshot migration and freshness/concurrency-safe persistence.
- [x] Implement a server-only availability service and GET /api/stock/availability with public visibility checks and safe failure states.
- [x] Implement POST /api/checkout with immediate server stock validation, trusted callbacks, and origin/rate controls.
- [x] Route storefront availability/checkout through the application API; block zero, insufficient, unknown, and untracked physical stock.
- [x] Refresh snapshots after confirmed admin stock writes and report local-refresh failures separately.
- [x] Verify available stock/API edge cases and document provider atomic-enforcement/concurrency limits; never decrement on checkout redirects.
- [x] Verify available edge cases, keyboard/focus behavior, responsive widths, auth, partial failures, and public regressions; record unavailable checks.
- [x] Run lint, types, build, meaningful tests, and git diff checks; record limitations.
- [x] Update wiki/admin documentation and lifecycle status to reflect actual delivery.

## Deferred verification and separate work

- [ ] Finish the revised file-picker/select/save/clear interaction in a working browser session; automation expired during this check.
- [ ] Verify final layouts at 200% zoom and with assistive technology.
- [ ] Establish hosted checkout atomic last-unit enforcement before claiming overselling prevention.

- [ ] Address excluded commerce modules, bulk tools, advanced inventory, or new roles only under separate requirements.
- [ ] Deploy or perform live-store verification only when separately requested.

## Independent catalogue extension — delivered

- [x] Add local catalogue/SKU/image/inventory/mapping/reconciliation schema and data services.
- [x] Add validated provider order reads and explicit link/adopt/create/sync operations with safe review states.
- [x] Switch admin list/create/detail to local records and expose inventory adjustments and synchronization.
- [x] Switch storefront to local catalogue, price ranges and explicit local variant selection.
- [x] Resolve local checkout IDs server-side and enforce local/remote eligibility and stock.
- [x] Verify isolated CRUD, ledger, mapping, sync/order replay, image access and checkout contracts.
- [x] Update operating guidance, run required checks and commit checkpoints.

## Product-only linking correction

- [x] Remove external variant ID inputs/display and resolve internal references from Hostinger product ID.
- [x] Add product-level Hostinger catalogue references and preserve existing SKU mappings through migration 0007.
- [x] Update mapping tests and operating guidance; run required checks and commit.


## Automatic provisioning revision — supported operations delivered

- [x] Define revised requirements, recovery invariants and actual provider capability boundary.
- [x] Add store-bound automation/image receipts and migration.
- [x] Implement automatic physical-product creation, generated names, local-first saves and bounded retry/continuation.
- [x] Remove normal manual ID inputs and expose precise synchronization/review status.
- [x] Copy multiple gallery images safely; preserve local gallery on remote failures.
- [x] Run integration/UI checks, lint/types/build and document/commit results.
- [ ] Implement automatic category creation/rename when Hostinger exposes a documented API; currently blocked.


## Confirmed creation status correction

- [x] Inspect reported local page and confirm known physical product in creation receipt.
- [x] Show confirmed creation separately from tracking/mapping readiness and target variant continuation.
- [x] Correct optional sale-price serialization and isolate initial tracking setup from price replacement.
- [x] Verify setup-rejection/resumption and UI states; run required checks and commit.
- [x] After explicit approval, resume the existing Kaju 200g item and verify its mapped ID, tracked zero stock, INR 100.00 price and both gallery attachments.


## Payment-first ordering revision

- [x] Clarify payment timing and define superseding requirements.
- [x] Add policy/tracking-mode and order-confirmation migration.
- [x] Implement stock-independent checkout eligibility and accurate customer wording.
- [x] Implement audited paid-order admin confirmation/rejection and inventory allocation.
- [x] Verify integration/UI/migration behavior, required checks and docs; commit.
- [x] Apply local migration and activate/read back policy on current mapped physical products without creating a customer payment.


## Disabled-action corrections

- [x] Inspect real storefront/confirmation controls and authenticate order payment totals read-only.
- [x] Implement clear storefront action states and visible admin disable reasons.
- [x] Add amount-aware payment-readiness schema/provider/reconciliation/decision handling.
- [x] Verify isolated regressions, required checks and actual button eligibility without a live decision; document and commit.


## Order details, timeline and refund tracking

- [x] Define requirements, provider/local ownership and refund-execution boundary.
- [x] Add operational snapshots, immutable timeline, refund case and request receipt migration/backfill.
- [x] Implement scoped detail reads, deduplicated observations, decision events and validated refund updates.
- [x] Add detail route, order links, relevant summaries/items/timeline and refund form.
- [x] Verify integration/privacy/migration/UI checks and required project checks; update docs and commit.
- [x] Apply local migration and inspect real order details without changing an order/refund decision.


## Order detail presentation refinement — delivered locally

- [x] Inspect current live layout and capture overview/refund evidence without mutations.
- [x] Define page hierarchy, refund visibility matrix, editor behavior and acceptance criteria.
- [x] Implement tested shared refund-presentation policy and compact page hierarchy.
- [x] Add conditional summaries and focused refund editor with accessibility/recovery behavior.
- [x] Verify fixtures/UI/responsive/keyboard, required checks and docs; record zoom verification limit and commit implementation.


## Closure

- [x] Create issue.md and pull-request.md supplementary handoff files.
- [x] Update central tracker and lifecycle summaries to Completed.
- [x] Retain provider limitations and deferred work without claiming completion.
- [x] Verify closure documentation consistency and commit.
