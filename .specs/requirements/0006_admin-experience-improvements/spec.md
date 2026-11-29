# ISSU-6: Independent catalogue, inventory and admin experience

## Closure

Completed at the user's request on 2026-11-29. The final workflow uses PostgreSQL catalogue/inventory, automatically provisioned Hostinger physical SKUs, payment before admin confirmation, order details/timeline and conditional local refund follow-up. Earlier stock-required and manual-linking requirements below are historical where superseded by R47–R71.

[Issue summary](issue.md) describes the delivered outcome; [pull request handoff](pull-request.md) records changes, validation, release notes and known limits. Category creation/rename remains blocked by the documented provider API. This closure does not claim that blocked capability, actual refund execution, production deployment or deferred checks were completed.

## Automatic provisioning revision — delivered capabilities and provider limit

Normal creation saves PostgreSQL first and automatically creates/updates each variant’s Hostinger physical product with the name `{product_name} - {variant_name}`. Operator-entered provider IDs are removed from the ordinary forms. Product galleries remain in PostgreSQL and are copied to physical products with durable per-image receipts. Provider failures preserve local saves and expose continuation/review states.

Requested category creation/rename is blocked by the absence of a documented Hostinger category/collection CRUD API in the connector and official SDK. This is an explicit incomplete part of the request; no guessed endpoint or fake category association is acceptable. Historical catalogue IDs are preserved separately, not reinterpreted as category IDs. R47–R51 supersede earlier manual-first journeys below. Migration `0008_catalogue_automation_receipts.sql` is required in addition to the earlier migrations. Supported physical-product/image automation is implemented; category creation/rename remains blocked.

## Previous delivered outcome

The application owns its catalogue and packaged SKU inventory in PostgreSQL. Hostinger holds mapped physical SKU records, their checkout prices/quantities, and hosted checkout/orders. The admin area supports independent products, variants, image galleries, reasoned inventory adjustments, movement history, and explicit provider adoption/linking/provisioning/synchronization.

The storefront keeps its existing visual design for now. It lists published local products and their active variants, shows a same-currency price range, requires an explicit variant choice, then resolves the local SKU to its trusted external checkout variant on the server. Current identity, publication, price and payment configuration must pass fresh server checks; current stock does not block payment-first checkout. Admin confirmation allocates inventory afterward.

Status: Completed at the user’s request on 2026-11-29. Local automated, isolated PostgreSQL/provider-fixture and browser verification are recorded in progress.md. Selected existing product synchronization and local migrations were verified during implementation; production release remains separate. Category automation is provider-blocked; actual refund execution and outstanding accessibility/image checks remain explicitly deferred.

## Scope and ownership

| Information | Owner |
| --- | --- |
| Catalogue product identity, description, currency, publication, categories and ordered images | PostgreSQL |
| Packaged variant label, unique SKU, intended price and local sellable-unit balance | PostgreSQL |
| Receipts, adjustments, verified sale deductions, movement and review audit | PostgreSQL |
| Hostinger catalogue ID linked to products; Hostinger physical product ID linked to packaged variants; internal checkout reference and sync state | PostgreSQL |
| Quantity and price actually offered through hosted checkout | Hostinger, explicitly synchronized and verified |
| Hosted checkout, payment and provider order state | Hostinger, reconciled through authenticated reads |

R37–R46 in requirements.md supersede earlier Hostinger-master catalogue/inventory requirements. R35–R36's professional form and image flow remain, with application-owned image editing separate from legacy provider-image constraints. All issue tracking remains in this repository's `.specs/`.

## Operator journeys

1. Create a private local product without a Hostinger connection, select its currency, and add packaged variants with unique SKUs and exact prices.
2. Select/review/save catalogue images, choose the main image and assign local categories. Draft/archived image bytes remain private; published catalogue images are served by the application.
3. Post stock receipts or corrections with signed units, a reason and a durable reference. Read the most recent 50 immutable movements for a SKU. Correct history with a new movement.
4. Link a tracked existing physical SKU, adopt an external product into a private local product, or create a dedicated physical Hostinger item for a local SKU. Each packaged variant maps to one configured-store product and checkout variant.
5. Reconcile orders, compare the confirmed remote baseline, synchronize intended price/stock/visibility, and verify the result. Drift, unresolved orders and ambiguous writes prevent ordering. Recorded manual reviews require aligned quantities and a reason.
6. Publish the local catalogue product. Unsynchronized/unlinked/inactive/zero-stock variants remain unavailable. A shopper must choose a local variant and quantity; the server checks both systems before hosted checkout.

## Compatibility and migration

Migrations `0005_independent_catalogue_inventory.sql`, `0006_inventory_posting_sequence.sql` and `0007_hostinger_business_references.sql` add local catalogue/inventory/mapping/reconciliation tables and immutable-movement protection. Keep earlier applied migrations unchanged. Existing Hostinger products, old drafts/publication receipts and infrastructure are preserved; no live data is automatically imported, published or changed. Adoption is explicit. Existing native multi-variant provider products need a deliberate migration plan; this revision uses dedicated physical products per packaged SKU.

Keep existing opaque HttpOnly sessions, server authorization/origin checks, BaseApi providers, upload validation, exact currency arithmetic, checkout receipts and trusted return URLs. Extend the existing Next.js server and PostgreSQL database; no separate backend service is added. Reuse shared table/UI conventions, React state/Context, react-hook-form and Zod.

## Inventory and integration boundaries

Each packaged SKU has independent whole-unit inventory. The first workflow's balance represents sellable packaged units, not shared bulk weight, warehouse locations, batch/expiry stock, shipment accounting or a reservation ledger. Those require explicit business rules. Price is positive per SKU, with one catalogue currency fixed after variants are added.

Authenticated provider order polling records a baseline of historical lines and posts later captured sales once. Pending/unpaid, changed, missing, inconsistent or refunded lines require review. Refunds never automatically restock physical goods. No local stock change is inferred from a browser checkout return.

Reconciliation is request-driven before synchronization and eligible checkout availability, plus an admin action. Reads are bounded to 20 list pages/200 orders and four concurrent detail reads. Incomplete, unstable, over-limit or failed reads block confirmation. Larger histories require a verified incremental/event integration. Customer addresses/emails are not retained in inventory tables.

Application operations are serialized and remote drift is checked before quantity writes. PostgreSQL and Hostinger writes cannot be one transaction; the provider has no established atomic compare-and-set guarantee here. A sale can race an external absolute-quantity update. Direct provider endpoints and other channels also remain separate from this application's gate. Do not claim atomic overselling prevention or complete order/payment management.

## Exclusions

Broader storefront redesign, shared bulk/packing conversions, warehouse reservations/locations, automatic refund disposition, order fulfillment/cancellation UI, new roles, imports/exports, bulk edits, permanent product deletion, automatic scheduled sync, live store mutations during verification, deployment and production migration execution.

## Design and verification basis

Use the user-requested ecommerce-development and data-table-design guidance. Standard semantic tables serve catalogue/SKU comparisons; recent inventory history is read-only. Local metadata, categories, images, inventory movements and provider synchronization retain distinct save boundaries. Professional editor layouts and the select/review/save/gallery image flow are retained.

Detailed acceptance criteria are in requirements.md; architecture, lifecycle and verification results are maintained in plan.md, todo.md and progress.md. Durable operating guidance is in `apps/frontend/wiki/admin/catalogue-inventory.md`.


## Confirmed creation/setup recovery correction

R52–R53 address a reported local Kaju 200g record: the durable receipt contains a confirmed Hostinger product ID, but stock setup failed with HTTP 422 before the final variant mapping. The UI must show “Created — setup incomplete” and the known ID, and continuation must reuse it. Keep creation completion distinct from tracking/mapping readiness. Correct absent sale-price serialization and avoid replacing prices during initial tracking setup. The precise live validation field remains unconfirmed; additional live diagnostic mutation was rejected by automatic approval review and requires explicit user approval after code/fixture verification.


## Payment-first ordering revision — implemented locally

The user chose Hostinger payment first and admin confirmation afterward, irrespective of stock availability. R54–R59 supersede the earlier physical-stock ordering gate for the current catalogue. Local inventory remains authoritative, but provider stock enforcement is disabled for these mapped items so hosted checkout can accept backorders. Paid order lines are imported for admin review; local stock is deducted only on explicit confirmation, with insufficient stock retaining the pending decision. Rejection is an audited local decision and does not automatically refund payment. Published/private/price/mapping/payment safeguards remain enforced. No redesign of the wider storefront or automatic fulfillment/refund workflow is included.


Payment-first delivery requires migration `0009_payment_first_confirmation.sql`. It has been applied to the local application, and both published Kaju mappings have been synchronized/read back with provider enforcement disabled and their existing quantity/price mirrors preserved. Admin order review is available at `/admin/orders`; fulfillment/refund actions remain separate. Production deployment is not included.


## Disabled controls correction

R60–R61 refine checkout and order-decision readiness. The storefront's initial disabled state means a variant must be chosen, not that stock is unavailable. Hostinger's reported completed order uses `not_required` while authenticated `paid_total` equals `total`; settlement must be assessed from both status and monetary totals rather than `captured` alone. Readiness explanations accompany disabled admin decisions. Existing payment-first policy, explicit admin decision, immutable inventory and refund/changed-order safeguards remain intact.


## Order detail and refund follow-up revision — delivered locally

R62–R66 extend order management with an admin-only details page, permanent timeline and a local refund-progress workflow. Hostinger refund execution is still unavailable through the verified API; recorded operator progress and observed provider refund totals are separate facts. This scope supersedes earlier exclusions only for order details/history and refund status tracking, not automatic refund/cancellation/fulfillment or restocking. No financial/order decision will be changed on live data during verification.


## Order details presentation revision — implemented locally

R67–R71 refine the delivered order page around the admin's next task. Refund follow-up is conditional, active cases have a compact prominent summary, and editing occurs only after an explicit action. Completed/cancelled history remains discoverable without an always-open form. The full page anatomy, visibility matrix, interaction states and acceptance checks are in [order-details-design.md](order-details-design.md). This revision updates presentation only; existing financial, confirmation, inventory, privacy and provider contracts remain authoritative.
