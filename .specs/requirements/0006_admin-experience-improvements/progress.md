# ISSU-6 progress

## 2026-11-28 — Specification and planning

- Read repository/frontend rules, central tracker, lifecycle templates, ISSU-5 specifications, and current admin documentation.
- Inspected admin shell, list/editor components, hooks, server composition, action contracts, admin types, provider pagination, local category membership, draft queries, and existing palette/shared primitives.
- Applied the requested ecommerce-development and data-table-design skills and relevant references, including their review checklists.
- Defined standard semantic tables for products, drafts, categories, and variant comparison; focused forms handle edits. Defined columns, price/stock semantics, scoped counts, query persistence, states, responsive behavior, and acceptance criteria.
- Recorded source-specific constraints: local drafts differ from remote draft-status products; draft summaries need bounded queries and durable publication-state classification; provider-side sort/filter/variant completeness must not be assumed.
- Created the five lifecycle files and added ISSU-6 to the infrastructure tracker as Planned. Application implementation remains pending.

## Verification

- Specification review: table pattern/anatomy, stable identity, data ownership, interaction scope, unknown values, error recovery, permission behavior, accessibility targets, and responsive rules are defined in requirements.md.
- Source and documentation inspection only; no runtime screen inspection, screenshots, live integration calls, or production writes performed.
- Passed documentation consistency checks: all five lifecycle files present, local links resolve, R1–R26 are unique and sequential, and the central tracker links the new spec.
- Passed frontend `npm run lint`, `npm run typecheck`, and `npm run build` (including standalone preparation), plus `git diff --check`. These check the unchanged application baseline; no application code was modified.
- No new behavior tests were needed for this documentation-only change. Implementation interaction, visual, and assistive-technology checks remain pending.

## Deferred

- Application implementation and its runtime/visual acceptance checks.
- Production deployment and live integration verification.
- New commerce modules, bulk operations, advanced inventory, role expansion, analytics, and unsupported provider capabilities as excluded in spec.md.

## Assumptions and open verification

- Catalogue volume and device usage are not measured; pagination is the planned default.
- Validate completeness of provider list variants before claiming full price/stock/count summaries.
- Inspect creation receipt states when implementing the safe draft-summary classifier. Do not infer that missing remote ID means publication never started.
- No product-policy decision is required to produce these files; current pricing, inventory, and publication policies are preserved.

## Stock scope extension — 2026-11-28

- User requested backend persistence of available stock and an availability API, reporting that published products can currently accept orders irrespective of quantity.
- Inspected public DTOs, catalogue loading, quantity helpers, product forms, direct quick-checkout provider calls, and existing storefront tests. Client checks already bound tracked stock; untracked variants allow up to 10,000 units. There is no application-server preflight or local stock snapshot. Live configuration/root cause is unverified.
- Expanded spec and requirements with R27–R34: variant-level PostgreSQL snapshots, GET availability API, POST checkout gate, fresh provider validation, storefront feedback, admin refresh, concurrency limits, and focused verification cases.
- Preserved Hostinger as inventory authority. Physical untracked/unknown stock now blocks the application checkout by design; snapshots do not reserve/decrement inventory. This supersedes the earlier note about preserving all inventory policies.
- Updated the plan, pending task list, and tracker. This remains planning-only; no migration, API, or application changes have been implemented.
- Documentation link/requirement consistency and whitespace checks are rerun for this extension. Earlier lint/type/build results apply to the unchanged application baseline, not implemented stock functionality. Live stock, final provider enforcement, and concurrency remain unverified.

## Implementation checkpoint 1 — persisted stock and guarded checkout

- Committed the plan as `b5521a5` before application changes.
- Added migration 0004 for per-variant snapshots, shared request budgets, and durable checkout receipts. Added public no-store availability and same-origin checkout endpoints; both use one fresh server eligibility check.
- Physical zero/insufficient/unknown/untracked stock blocks ordering. Confirmed observations persist; serialized reads prevent older refreshes overwriting new ones. Provider outages fail closed.
- Storefront now uses the application API and keeps duplicate/uncertain checkout attempts under the same receipt. Admin stock saves refresh availability and distinguish remote save from local-refresh failures. Unknown edit quantities no longer default to zero.
- Passed lint, typecheck, production build, diff checks, and 28 automated tests; three opt-in database suites skipped in the default run. A focused lock-overlap test verifies the application concurrency contract, not final hosted-payment stock enforcement.
- No live stock changes, checkout creation, payment, deployment, or production migration performed. Provider atomic last-unit enforcement remains unverified.

## Implementation checkpoint 2 — admin tables and editors

- Stock checkpoint committed as `9a36dd2`. Migration 0004 applied to disposable PostgreSQL only; the existing opt-in admin database suite passed (29 tests passed in that run, two unrelated opt-in suites skipped).
- Added a shared semantic DataTable and pagination, desktop navigation rail/mobile modal navigation, independent catalogue/drafts views, URL-backed list context, bounded receipt-aware draft summaries, and searchable/sortable category tables.
- Added variant comparison and a focused validated editor, explicit unknown-stock fields, snapshot check times, dirty-form protection, scoped saves, and safe return links.
- Browser-tested disposable fixture drafts/categories: sign-in, draft pagination, detail/back context, category search, edit dialog Escape/focus restoration, and navigation. Checked responsive widths 360/768/1440 with table overflow contained; no live commerce credentials enabled in preview.
- Browser inspection exposed a receipt-only publication state that the old draft detail treated as private. Updated detail reads to recover known remote IDs from complete receipts and block fresh publication on uncertain receipts. Server publication safeguards remain intact.
- Isolated PostgreSQL stock/draft suite passed: persistence, zero/null/untracked handling, refresh failures retaining successful timestamps, lock overlap, receipt classification, literal name search, and 25-row pagination/counts.
- Full validation and final limitations will be recorded after review.

## Implementation checkpoint 3 — product form arrangement and images (2026-11-29)

- User requested a more professional product detail/edit arrangement, especially the image flow; added R35–R36 before these changes.
- Added a shared editor header and section layout with main/supporting columns, scoped action footers, product overview/category panels, and draft publication/recovery panels. Updated existing/new product and draft screens.
- Reworked images into select/review/save and saved-gallery stages, with capacity hints, a clear-selection action, main-image labels, private-only main/remove controls, attachment states, and missing-preview fallbacks. Existing durable partial/uncertain upload handling is preserved and duplicate upload submission is guarded synchronously.
- Browser checks confirmed the earlier unknown-stock variant form and field validation. Browser automation expired/stalled during later image file-picker verification; the final revised end-to-end picker flow and final layout screenshots are unverified. No claim of complete visual or assistive-technology coverage.
- Added three passing UI markup tests for queued versus saved images, capacity/errors, main ordering, private versus published controls, empty galleries, and scoped section actions. The tests use installed React tooling; no package dependency was added.
- Temporary preview routes have been removed. Only disposable records were used; live commerce credentials were disabled for preview.

## Final verification record — 2026-11-29

- Plan checkpoint: `b5521a5`; stock/checkout checkpoint: `9a36dd2`; admin tables/editors checkpoint: `8272c08`. Product form/image refinement is the next commit.
- Final checks passed: lint, typecheck, production build including standalone preparation, 30 default automated tests (four opt-in suites skipped in that default run), and all three UI markup tests. Separately, the admin database suite and ISSU-6 stock/draft database suite passed against explicitly disposable databases, and migration 0004 applied successfully there.
- Final diff whitespace and documentation-link checks passed. No new runtime/package dependency was added; only a separate test:ui script uses installed React tooling. Pre-existing `.agent` changes were left untouched.
- The preview server was stopped. Temporary preview routes were removed; disposable database/container cleanup is performed after verification. No production migrations, deployment, live checkout creation, stock edits, or payments were performed.

| Review area                                                   | Result                            | Evidence / limit                                                                                                                |
| ------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Table patterns, identity, counts, typed money/stock semantics | Pass                              | Shared semantic table; summary/query tests and isolated draft pagination/receipt tests                                          |
| Permissions and mutation integrity                            | Pass for exercised contracts      | Existing admin DB suite, stock/API origin/replay tests, server-only provider validation; no live account changes                |
| Stock snapshot persistence/freshness/concurrency              | Pass for application contract     | Isolated PostgreSQL stock suite and overlapping-lock tests; stale data never authorizes checkout                                |
| Price precision and unknown quantity                          | Pass for exercised cases          | Exact-money tests; variant validation observed in browser; stable field labels/error associations                               |
| Image states and action permissions                           | Pass for rendered states          | UI markup tests cover queued/saved separation, capacity, errors, main order, private actions, published recovery, empty gallery |
| Browser navigation/category focus and narrow table overflow   | Pass for earlier table checkpoint | Disposable fixture checks at 360/768/1440px; category Escape returned focus to invoking Edit control                            |
| Final form/image layout and picker interaction                | Unverified end to end             | Browser session expired/stalled during later picker verification; final screenshots not obtained                                |
| 200% zoom, screen reader coverage                             | Unverified                        | Must be checked in a functioning interactive browser/assistive-technology session                                               |
| Provider atomic checkout stock enforcement                    | Unverified                        | Preflight is not a reservation; direct provider endpoints remain separate                                                       |
| Orders/payments/warehouse ledgers, deployment                 | Not applicable                    | Explicitly excluded from ISSU-6                                                                                                 |

## Independent catalogue revision — started 2026-11-29

- User requested implementation of the PostgreSQL-owned catalogue/inventory architecture discussed in the steelman review.
- Added superseding R37–R44 before implementation. Current stock snapshots are insufficient as a catalogue/inventory master; introducing permanent local product/SKU IDs, ledger records and provider mappings.
- Inspected existing routes, providers, catalogue loader, checkout service, forms and migration conventions. Verified official Hostinger SDK order list/retrieve and variant contracts; order polling is available, while atomic quantity compare-and-set and webhook guarantees remain unestablished.
- Proceeding with independent packaged SKU balances. Shared bulk stock and automatic refund restocking require explicit policy and are excluded.

## Independent catalogue checkpoint — 2026-11-29

- Revised plan committed as `0ee8740` before implementation.
- Added migration 0005 for PostgreSQL products/SKUs/images/categories, immutable inventory movements, permanent store/product/variant mappings, creation receipts, order-line baselines and review records.
- Added independent local product/SKU forms and inventory adjustment/history/synchronization controls. New product creation no longer depends on provider metadata. Hostinger items and legacy publication recovery remain separate.
- Added create/link/adopt/synchronize/review operations; reads are bounded, writes use fresh baseline checks, and ambiguous creation/stock writes require review rather than blind retry. Authenticated order polling deduplicates captured sales and holds pending/refund/changed/missing line states for explicit review. No PII/address payload is retained.
- Storefront now reads local published products/categories/images and shows same-currency price ranges with mandatory local variant selection. Availability resolves local UUIDs to external checkout IDs, checks matching price and stock on both sides, and rejects raw external ID bypasses. Exact internal stock is omitted from public catalogue DTOs.
- Passed isolated PostgreSQL/provider-fixture coverage for local independence, SKU uniqueness, image privacy, category filtering, historical baselines, sale replay, receipt replay, drift, unpaid/captured transitions, refund disposition, uncertain writes, creation deduplication, immutable ledger and trusted checkout mapping.
- Lint, typecheck and production build passed. Default tests passed (30 tests; opt-in database suites skipped in that run), and five UI markup tests passed, including price range and required variant selection.
- No live store mutations or production migration/deployment performed. Remaining limits: independent packaged units only; bounded request-driven order reconciliation; provider atomic quantity updates/last-unit behavior unverified; visual checks follow separately.

## Independent catalogue final review — 2026-11-29

- Functional checkpoint committed as `6ba2e19`.
- Browser verified a local product and its SKU controls with all live commerce credentials disabled, posted a disposable +5 stock receipt and observed the resulting balance/history entry. Verified independent storefront rendering and the ₹199–₹799 range with mandatory selection and unlinked options blocked. Desktop and 360px checks showed contained layout (document width and scroll width both 360px).
- Final review separated the details form's revision from independently refreshed SKU/category/image state so an unrelated save cannot silently advance its concurrency token. Reconciliation preserves unsaved fields. Adoption network errors now restore the pending UI and give recovery guidance.
- Refined operator wording and made image-capacity text accurate for published local products. Products remains the primary navigation destination; external Hostinger items are separate.
- Paid quantities exceeding either the local balance or the reconciled remote baseline are held for review rather than guessed.
- Source of truth documented in the rewritten spec and independent catalogue operating guide. Old Hostinger-master notes are retained only as historical/legacy guidance and explicitly superseded.

- Added forward-only migration 0006 after final ledger review: a monotonic posting sequence preserves balance ordering for multiple movements posted in one reconciliation transaction. Applied migration 0005 was left unchanged.

## Independent catalogue verification summary

- Passed final lint, typecheck, production build/standalone preparation, 30 default tests and all five UI tests. Five opt-in suites are skipped in the default run; the relevant independent-catalogue suite and legacy admin/auth/publication suite were separately run and passed against isolated PostgreSQL databases.
- Migration 0005 and the forward-only 0006 ordering follow-up applied successfully to disposable databases. The catalogue suite verifies the complete integration contract with fixture-only provider responses, including extra currency preservation, unique mapping rollback, explicit sale/refund handling, lost responses, and ledger immutability/ordering.
- Browser evidence: authenticated local product page, distinct local/remote quantity columns, a posted +5 receipt and its audit-history entry, local storefront range/mandatory selection while external access is disabled, desktop layout and 360px reflow without document overflow.
- Provider live response compatibility, atomic last-unit enforcement, full final file-picker end-to-end flow, 200% zoom and assistive-technology checks remain unverified. Bounded order polling and independent-pack assumptions are documented, not hidden.
- Production adoption/release is separate: apply 0005/0006, explicitly adopt or link existing physical SKUs, populate local images/categories, review stock, synchronize and publish. No existing live items were overwritten or automatically imported.
- The preview server and temporary browser tab were closed; the disposable database container is removed after these checks. Pre-existing `.agent` changes remain untouched.

| Current review area                                    | Result                        | Evidence / boundary                                                                                                             |
| ------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Independent catalogue/variants/images/categories       | Pass                          | PostgreSQL integration and public/private image checks; no provider calls needed for local CRUD or browsing                     |
| Inventory, replay, drift and synchronization recovery  | Pass for application contract | Authenticated fixture order reads, immutable/idempotent movements, baseline/drift/uncertain-write tests, explicit manual review |
| Local ID checkout, price range and explicit choice     | Pass                          | Trusted external-ID resolution test, currency/range UI tests, browser storefront observation                                    |
| Existing authentication/publication recovery           | Pass                          | Legacy isolated admin suite with current migrations                                                                             |
| Table/form responsive behavior                         | Pass for exercised screens    | Actual local SKU/receipt/history screen and 360px document/scroll-width check                                                   |
| Live provider concurrency/scale guarantees             | Unverified                    | No compare-and-set or final atomic checkout guarantee established; polling bounded to 200 orders                                |
| Broader storefront design, shared bulk/warehouse model | Not applicable                | Explicitly deferred by scope                                                                                                    |

## Hostinger product-only linking correction — started

- User clarified that every local variant is a separate Hostinger product and there is no operator-facing variant ID.
- Added R45 before changes. Official physical-product API documentation describes a single internal default variant; this is an integration detail, not a second business object the operator should manage.
- Removing the manual external variant ID field and resolving the existing internal mapping server-side from the product ID.

- User confirmed reference ownership: Hostinger catalogue IDs link to PostgreSQL products; Hostinger physical product IDs link to local variants. R46 adds explicit reference fields and preserves stable internal UUIDs. The earlier catalogue-scope question is resolved at the association level; no undocumented provider catalogue CRUD is assumed.

## Hostinger reference correction — delivered 2026-11-29

- Product details now accept an optional Hostinger catalogue ID, scoped to the configured store and unique within that store. Local variants store the Hostinger physical product ID. PostgreSQL UUIDs remain stable for relations, images, inventory and checkout requests.
- Forward-only migration 0007 adds product references and renames existing variant mapping columns without discarding their values. Earlier applied migrations are unchanged. Catalogue references are stored associations; no undocumented provider catalogue lookup is assumed.
- Removed operator entry/display of the provider's internal checkout reference. Linking a physical product resolves its single tracked checkout item automatically and rejects ambiguous mappings.
- Passed the isolated PostgreSQL/provider-fixture suite, including migration mapping preservation, reference persistence/uniqueness/validation, product-only linking, ambiguous checkout rejection, creation recovery and trusted checkout mapping. No live Hostinger writes or production migration were performed.
- Passed lint, types, 30 default tests (five optional database suites skipped), all five UI tests, production build and whitespace checks. Release requires migration 0007 in addition to earlier migrations. Existing broader visual/live-provider verification limits remain as recorded above.


## Automatic provisioning revision — started 2026-11-29

- User authorized the category/product automation flow and PostgreSQL-owned image gallery. Applied ecommerce-development and data-table-design guidance and read the local frontend/server-action rules.
- Verified official connector operation schemas and Hostinger SDK endpoint inventory: physical creation, product update/collection assignment and image upload/attachment are documented; category creation/rename and media delete/reorder are not exposed. Product update requires collection IDs to already exist. Sources: https://github.com/hostinger/api-php-sdk/blob/main/README.md and https://github.com/hostinger/api-php-sdk/blob/main/docs/Api/EcommerceProductsApi.md .
- Implementing supported automatic physical-product provisioning and gallery copying with persistent local-first recovery. Category creation remains an explicit blocker, rather than a fabricated integration. No live account mutation is needed for implementation.


## Automatic provisioning checkpoint — 2026-11-29

- Revised plan committed as `3922b30` before implementation.
- Added forward-only migration 0008 for persistent synchronization feedback, store-bound provisioning receipts and per-variant/image attachment receipts. Known existing receipt stores are backfilled; unknown stores remain blocked. Historical catalogue reference values are preserved but removed from normal input forms.
- Product, variant, inventory and gallery actions now commit PostgreSQL first and attempt automatic provider work afterward. Local records remain saved on provider/configuration failure. Variants automatically create physical products named exactly `{product_name} - {variant_name}`, initialize tracked stock, and synchronize intended price/quantity/visibility. Product/variant rename propagation is verified. No normal separate create/link step or manually entered catalogue/checkout IDs remain.
- Added continuation batches (three variants, three new images per variant per request), prioritizing actionable later rows over blocked creation receipts. Confirmed physical creations and gallery attachments are reused. Uncertain results require review rather than blind retry. Store changes cannot redirect an earlier creation receipt.
- Copied product gallery images using the existing signed, credential-free storage upload and authenticated attachment flow. Copy receipts survive local deletion. Local removals/main-image changes report remote review because the documented provider API cannot delete/reorder existing media. Variant-specific image assignment remains deferred.
- Preserved stock-ledger/reconciliation gates, current baseline validation and ambiguous-write holds. Added final metadata readback/product revision checks and local update-version checks so stale network outcomes cannot certify newer changes. Stock edits follow product-before-variant lock ordering. Pristine details forms adopt refreshed revisions; unsaved edits retain their concurrency token.
- Passed lint, typecheck, production build/standalone preparation, 30 default tests (six optional database suites skipped), all seven UI tests and git whitespace checks. The expanded isolated catalogue suite separately passed automatic creation/name/stock/rename, local-save preservation, creation/image replay, uncertain image attachment, store scoping, three-variant/four-image continuation and concurrent metadata-edit scenarios with fixture-only provider responses.
- A second isolated upgrade suite passed against a fresh disposable database: migrated through 0007 with legacy mappings/known and uncertain receipts, applied 0008, verified references remained intact and only known stores were backfilled, then verified migration replay was harmless.
- Browser checked authenticated local creation and variant save with all live Hostinger access disabled: no normal provider-ID fields, saved variant row, preserved product/variant data and visible pending/review/category capability feedback. Screenshot confirmed the existing contained table/gallery layout. File chooser automation timed out and the desktop app picker was unavailable to automation; the full multi-file picker-to-save interaction remains unverified. The new empty-product status wording is covered by a UI test and avoids claiming that zero physical products synchronized.
- No production migration, deployment or live Hostinger mutation occurred. Category creation/assignment/rename remains explicitly blocked by the missing documented provider operation, so the full revised scope is not marked complete. Live provider compatibility/concurrency, remote image delete/reorder, full picker flow, fresh mobile/zoom and assistive-technology checks remain outside the verified results.

| Revision area | Result | Evidence / remaining boundary |
| --- | --- | --- |
| PostgreSQL primary catalogue and local-first saves | Pass | Existing local catalogue reads; outage/configuration fixture tests and authenticated browser saves |
| Automatic physical products, generated names and stock | Pass for application contract | Fixture integration, stock/price/readback, rename and concurrent-edit checks |
| Multiple image copies and duplicate protection | Pass for application contract | Three-image continuation, main-first attachments, persistent completed/uncertain/deleted-image receipts |
| Upgrade safety and store ownership | Pass | Separate 0007-to-0008 fixture database upgrade and cross-store no-network assertion |
| Operator feedback and normal ID-free forms | Pass for exercised screens | Browser creation/variant forms and seven UI tests |
| Automatic Hostinger categories | Blocked | Connector and official SDK expose no verified category create/rename/list contract |
| Live provider behavior and full browser image-picker interaction | Unverified | Fixture-only writes; picker event timed out |


## Confirmed creation status correction — started 2026-11-29

- User reported “Creation pending” despite a created physical product and supplied a local admin page. Authenticated browser/read-only database/provider inspection confirmed the receipt has a physical product ID while the variant mapping remains null. Hostinger reads confirm one default checkout item, draft visibility, zero quantity and inventory tracking disabled.
- Resuming the existing receipt reproduced HTTP 422 at tracking setup without a second creation. The precise validation field is not confirmed. Automatic approval review rejected a further live validation-inspection update because it could alter SKU/tracking/quantity/prices. No workaround or further live write will be attempted without explicit approval; code and isolated checks proceed.


## Confirmed creation status correction — code verified 2026-11-29

- Admin catalogue reads now join durable creation receipts. A confirmed creation ID is visible before the final tracking/checkout mapping exists. Both the variant table and Hostinger panel distinguish created/incomplete setup from a creation whose outcome is unknown or has not started. No migration or fabricated final mapping is required.
- The variant-panel continuation action targets its own validated variant instead of a general product batch. Existing store-bound receipt/resumption and duplicate-creation safeguards are retained.
- Initial stock tracking setup no longer sends a price replacement. The management API boundary validates batch inputs, omits absent optional sale amounts, preserves numeric sale values including zero, and keeps the complete currency list. This is covered by payload tests; the exact live HTTP 422 validation field remains unconfirmed.
- Expanded the isolated provider/database fixture to reject tracking setup after physical creation, assert that the receipt ID remains visible while the final mapping is absent, then resume successfully and assert that creation count stays at one. Fixture batch validation also rejects explicit null sale prices. The suite passed.
- Passed lint, typecheck, production build, 30 default tests (six optional database suites skipped), eight UI tests and git whitespace checks. Browser reloaded the supplied localhost page and verified the actual 200g Hostinger panel shows “Created — setup incomplete”, its existing physical product ID, and an explanation that continuation reuses the product. The table also shows incomplete setup for the subsequently added 500g variant.
- A read-only Hostinger query confirmed the existing 200g physical product has draft status, quantity zero, one default checkout item and tracking disabled. The earlier known-receipt continuation reproduced HTTP 422 without a new creation. Subsequent live mutation was blocked by automatic approval review; no workaround or further live write was performed. Final tracking/stock/price/image setup remains awaiting explicit user approval. No credentials were stored in source or documentation.


## Approved existing-item recovery — 2026-11-29

- After explicit user approval, resumed only the existing Kaju 200g creation with a guard confirming its saved physical ID, SKU KAJU001, INR 100.00 price and zero local stock. No new physical product was created.
- Live readback confirmed the same physical product is published, SKU KAJU001, inventory tracking enabled, quantity zero and price 10000 INR minor units. PostgreSQL now retains its final physical/checkout mapping with synced state, confirmed remote quantity zero and no synchronization error or order-review hold.
- Both saved gallery images were uploaded and attached. Their per-image receipts are complete and Hostinger media readback shows two items. This verifies the corrected setup payload and image-copy flow for this specific live item; broader provider concurrency guarantees remain unverified.
- The product-level status remains pending because its other packaged variant is unfinished. The 500g variant was outside the explicitly approved recovery and was not synchronized in this operation. Category automation remains blocked as previously documented.


## Payment-first ordering revision — started 2026-11-29

- User changed the business policy: accept orders regardless of stock and let admin confirm afterward. Explicit clarification chose Hostinger checkout/payment first, rather than unpaid requests.
- Existing local/provider stock gates cannot implement this by simply enabling a button. Provider inventory enforcement must be disabled for mapped items, inventory tracking retained in PostgreSQL, and paid-order confirmation separated from payment capture.
- R54–R59 define the superseding behavior, transaction/replay boundaries and explicit refund/fulfillment exclusions before implementation.


## Payment-first implementation and local activation — 2026-11-29

- Plan committed as `9e02a34` before implementation. Added migration 0009: current/new variants use admin confirmation, observed provider enforcement is recorded, fresh eligibility is bound to the checked local revision, and order lines retain audited pending/confirmed/rejected decisions. Previously applied sales/baselines remain confirmed; immutable ledger history is unchanged.
- Current catalogue checkout ignores zero/insufficient stock and inventory-review flags while checking fresh public identity/publication, matching management/public prices and currency, payment setup, mapping and disabled provider enforcement. It returns `awaiting_confirmation` rather than claiming stock exists. Public requests never change provider enforcement. The legacy stock-required path retains its earlier gate for compatibility.
- Provider synchronization now disables automatic inventory enforcement for the current policy while keeping quantity mirrors. Stored enforcement mode ensures only actually tracked provider baselines are decremented when appropriate; untracked mirrors are not reduced by payment. Paid capture no longer posts stock for the current policy.
- Added authenticated Orders navigation/route, a compact shared table with search, decision filtering, pagination and loading/empty/error feedback, and focused reasoned confirmation/rejection dialogs. Fresh provider/order checks, store serialization, product-before-variant locking and transactional decisions prevent duplicate or partial allocation. Multiple lines sharing a SKU are checked as a combined quantity. Insufficient stock leaves the paid order pending. Confirming records local business approval/allocation; fulfillment remains separate. Rejecting records a local decision and leaves captured-payment refund handling explicitly in Hostinger.
- Hardened cross-workflow behavior: legacy inventory review cannot silently baseline an undecided payment-first order, and provider item/quantity/price changes cannot be accepted from a stale local snapshot. Reconciliation retains baseline/applied history and cannot repeat confirmed sale movements.
- Passed lint, typecheck, production build/standalone preparation, 30 default tests (six optional database suites skipped), eight UI markup tests and whitespace checks. UI contracts include the payment-before-confirmation customer wording. The isolated catalogue suite separately passed zero-stock checkout eligibility, above-stock quantities, provider-enforcement mismatch, price drift, pending captures, insufficient stock, stale review, confirmation/replay/concurrency, combined multi-line quantities, changed/refunded orders, non-refunding rejection and preservation of pending orders across inventory review. No fixture creates real payment.
- The separate fresh-database upgrade suite passed migration through 0007 into 0008/0009 with existing mappings/receipts and a historical applied sale; it preserved IDs, store ownership and confirmed historical allocation without another deduction.
- Applied migration 0009 to the existing local application. Read current published mappings before activation: Kaju 200g had SKU KAJU001, INR 100.00 and quantity 50; Kaju 500g had SKU KAJU002, INR 300.00 and quantity 90. These user-updated current balances were preserved. Synchronized only those existing mapped published products; the unrelated private/unmapped draft was untouched. Both read back synced with Hostinger `manage_inventory=false`, unchanged quantities and prices, and successful `awaiting_confirmation` eligibility for a requested quantity one greater than local stock.
- Browser verified the actual localhost storefront with 200g quantity 51 against stock 50: “Available to order — admin confirmation follows payment” and enabled Buy now, without clicking checkout or creating payment. Verified the new authenticated Orders page, navigation, loading-to-empty queue, filters, scoped pagination and its fulfillment/refund explanation; captured its desktop layout for review. There are no mapped real paid orders to exercise a live decision, so decision correctness is fixture-verified only. Fresh mobile/zoom/assistive-technology coverage remains unverified.
- No real customer checkout/payment, refund, fulfillment, order confirmation/rejection or production deployment was performed. Order import remains bounded/request-driven through Refresh orders; category automation remains blocked by the missing documented provider API as before.


## Disabled-action correction — started 2026-11-29

- Browser confirmed the storefront initially labels its missing-selection state “Unavailable”; choosing 200g resolves to enabled Buy now with payment-first eligibility. This is misleading action-state wording, not a stock gate.
- The real admin order is pending locally with Hostinger payment status `not_required`. Read-only authenticated provider inspection shows completed status, paid total equal to the order total, and no refund. The current parser drops paid/total amounts and both UI/server decisions require `captured`, producing the false hold.
- Official SDK detail fields define total, paid total and refunded total in minor units. Implementing amount-aware readiness without assuming all `not_required` orders are paid or automatically confirming the reported order.


## Disabled-action correction — verified locally 2026-11-29

- Added precise shared checkout action states. Before selection the button reads “Choose a variant”, invalid quantities request correction, pending eligibility reads “Checking checkout…”, and actual provider failures read “Checkout unavailable”. Retry is offered after a completed failed check rather than during loading. Variant selection remains explicit.
- Added migration 0010 for minimal order/paid totals and readiness, and included validated amount fields in authenticated provider parsing. Reconciliation, inventory review and fresh decisions share the same settlement predicate. `captured` retains legacy compatibility; `not_required` requires known validated totals with paid total covering total. Missing/partial payment and other payment states remain blocked, as do refund/cancellation/return and item-change checks.
- Amount/readiness values participate in the decision revision hash and review signatures, preventing an old review from certifying changed settlement. No customer PII was added. Confirmation still posts stock only after an explicit admin decision, with transaction/idempotency protections unchanged.
- Added a focused shared admin decision component with human-readable payment labels and visible explanations for payment review, item changes and insufficient combined stock. Settled orders expose Confirm/Reject; unpaid orders do not become eligible merely from a `not_required` label.
- Passed lint, typecheck, production build/standalone preparation, 32 default tests (six optional database suites skipped), nine UI tests and whitespace checks. The isolated PostgreSQL/provider suite separately passed known/missing/partial not-required payment behavior, eligible import without automatic confirmation, reasoned confirmation and exactly-once allocation, unpaid rejection, and the existing checkout/refund/change/concurrency cases. Additional unit/UI tests cover checkout labels, numeric payment settlement and action explanations.
- Applied migration 0010 locally and refreshed the reported order through authenticated provider reads. Readiness is true, item review is clear, decision remains pending, ordered quantity is 20 and local stock remains 50. Browser verified the initial Choose a variant → Checking checkout… → enabled Buy now flow, then the actual order row showing No payment outstanding with enabled Confirm and Reject. No customer checkout/payment, refund, live order decision or stock allocation was performed.
- Source of settlement evidence: authenticated live order total/paid-total fields and the official SDK OrderDetailResource contract. No assumption that every `not_required` status means paid was introduced. The real order remains for the user to decide.


## Order detail and refund follow-up — started 2026-11-29

- User requested an order details page, relevant timeline events and a refund-status update workflow. Continuing ISSU-6, with refund execution distinct from operator tracking and provider-observed amounts.
- Inspected current provider parser, settlement predicate, order reconciliation, transactional decisions and shared table/UI patterns. Read project/frontend rules, requested commerce/table skills and backend security/order-management guidance. The provider detail contract exposes totals, contact, addresses, items, fulfillment and creation time; no verified refund execution endpoint is introduced.
- Defined R62–R66 and the persistence/recovery boundaries before source changes.


## Order details and refund follow-up — delivered 2026-11-29

- Plan committed as `3643fca` before implementation. Added migration 0011 for store-scoped operational snapshots, immutable timeline events, refund follow-up cases and durable update receipts. Existing imports/decisions/allocations are backfilled from known records; unknown historical transitions and placement times are not fabricated.
- Order IDs now open an authenticated detail page with order/payment/fulfillment summaries, items and current local stock, money breakdown, fresh customer/address details, a paginated timeline and a focused refund form. Provider timestamps, observed changes, reconstructed history and admin actions have distinct provenance. Unchanged refreshes do not duplicate events.
- Refund tracking supports requested, processing externally, partially refunded, refunded, failed and cancelled follow-up states with reason, amount bounds, evidence references, stale-revision rejection and safe retry receipts. Rejected paid orders open follow-up automatically. Admin-recorded refunds remain separate from Hostinger-reported refunds; these updates execute no refund, cancellation, fulfillment, messaging or inventory movement.
- Only allowlisted operational fields are persisted. Customer email/address/phone appear only from a successful authenticated live read and are absent from cached snapshots/events. Provider failure shows cached operational details and blocks refund editing until refreshed. Dirty refund fields survive provider/timeline refresh and stale edits require review.
- Isolated PostgreSQL/provider tests passed: concurrent/stale/replayed refund updates, changed request rejection, transition/amount/evidence rules, immutable events, observation deduplication, pagination, privacy, cached outage recovery, store isolation and unchanged stock. The upgrade suite verified honest historical backfill. Migration 0011 applied successfully to the actual local app database.
- Browser verified the actual rejected order detail page, six relevant timeline events, source/actor/timestamp distinctions, amounts/customer sections and refund form. Repeated refresh retained the event count; unsaved form text survived refresh and was discarded without saving. Desktop layout was inspected. No real refund-status update, order decision, payment, allocation, provider write or message was performed. Fresh mobile/zoom/screen-reader coverage and production deployment remain unverified.
- Final project checks passed: lint, strict types, 33 default tests (six optional database suites skipped), 11 UI tests, production build/standalone preparation and whitespace validation. The isolated integration and upgrade suites ran separately against disposable databases. Pre-existing `.agent` changes remain untouched.


## Order detail design refinement — planned 2026-11-29

- User requested a better-designed order details page and refund follow-up only when required. Reviewed the actual page using Product Design audit guidance and ecommerce order-management principles; captured and reopened two screenshots in /tmp/jmintl-order-design-review/. No order/refund form was submitted.
- Overview: distinct payment/decision/fulfillment facts and semantic item table are sound, but equal-weight status cards fail to surface the rejected/fulfilled conflict or refund priority. Refund section begins below items. Refund form: all controls are always expanded and dominate vertical space; timeline follows the entire form, while payment/customer details appear later at this intermediate width. Small muted helper text also needs contrast/readability verification.
- Added R67–R71 and order-details-design.md with a conditional visibility matrix, prominent active-case summary, compact terminal history, focused dialog editor and responsive/accessibility checks. This is a design/specification change only; no application implementation or business-policy change was made.
- Screenshot evidence covers the actual rejected/requested case at the current intermediate viewport. Other refund states are source-grounded planned fixtures, not browser-verified screens. Keyboard, contrast ratios, mobile and zoom verification remain implementation acceptance work.
- Planning verification passed: lifecycle links and unique R67–R71 requirements, lint, strict types, production build/standalone preparation and whitespace checks. No behavior tests were added or rerun for this documentation-only checkpoint.


## Order detail presentation refinement — delivered locally 2026-11-29

- Implemented R67–R71 using existing admin tokens and semantic tables. The header has compact distinct statuses/freshness; active refund work appears first with the local rejection/provider fulfillment discrepancy in one panel. Payment/customer content precedes the timeline in the single-column reading order. Opaque references, payment breakdown and secondary evidence are disclosures.
- Added a pure tested presentation policy for hidden ordinary orders, active requested/processing/partial/failed cases, terminal cancelled/refunded history, unknown rejected payments, provider-only refunds, prior provider baselines, discrepancies and stale-provider cases. Rendering never opens a case or triggers a financial/inventory action. Unknown amounts remain unknown; provider and operator totals remain separate.
- Moved editing into a native modal/full-screen mobile dialog. Partial/full recording reveals amount/reference fields; other steps retain the previous cumulative amount. Requested target changes are explicit. Reason/reference errors are associated with their fields; stale/replay behavior remains server-authoritative. Reload latest fetches fresh provider/case data after confirming discard; failed refresh preserves edits. Native modal behavior, Escape/discard protection, pending controls and opener/fallback focus restoration are implemented.
- Browser verified the actual rejected/requested order at 1440/768/360 widths, page/table overflow containment, full-screen mobile editor, conditional partial fields, reason validation/focus, Escape without edits, rejected dirty discard retaining text, accepted discard clearing it and restored Update-button focus. Verified Reload latest disables fields while reading provider data, re-enables on success and advances last-observed time without adding duplicate timeline events. No real progress update, order decision, refund transfer, allocation, provider mutation or customer message was submitted.
- Saved and reopened a final cropped screenshot showing the summary without customer contact/address data at /tmp/jmintl-order-details-design/order-refund-summary.jpg; screenshots are not committed. Ordinary/terminal/stale variants are fixture/UI tested, not live-mutated into those states.
- The current address display DTO does not establish field completeness, so shipping/billing remain separately visible rather than guessing equivalence. Timeline provenance text uses stronger contrast. Actual 200% browser zoom could not be activated through available shortcuts; zoom and screen-reader coverage remain unverified. Browser checks of all success/terminal transition screens were not performed on real data.
- Validation: lint, strict types, 34 default tests (six optional database suites skipped), 12 UI tests, production build/standalone preparation and whitespace checks. No migration, new runtime dependency or backend contract change was introduced. Pre-existing .agent submodule changes remain untouched.


## User-requested closure — 2026-11-29

- Marked ISSU-6 completed in the central tracker and current lifecycle summaries. Added the two requested supplementary files: issue.md for the business outcome and pull-request.md for developer/release handoff. No remote issue or pull request was created.
- Preserved category automation as provider-blocked, actual refunds as externally executed, and production release/accessibility/image verification as deferred. Historical stock-required checkout rules are explicitly superseded by the delivered payment-first policy.
- Latest application checkpoint `9b0efa1` passed lint, strict types, 34 default tests (six optional database suites skipped), 12 UI tests, production build and whitespace checks. Isolated database/migration suites and browser results are recorded above. This closure changes documentation only; application checks were not repeated without a source change. Closure verification checks lifecycle files, local links, status consistency and whitespace.
- Pre-existing .agent submodule changes remain untouched.
