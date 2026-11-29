# Independent catalogue and packaged SKU inventory

PostgreSQL owns the customer-facing catalogue: product identity, description, currency, publication state, ordered images, categories and packaged variants. `/admin/products` lists these local records. `/admin/hostinger` lists external physical items separately. The storefront reads the local catalogue even when Hostinger is unavailable; checkout availability still fails closed when the provider cannot be verified.

## Setup and adoption

Apply `0005_independent_catalogue_inventory.sql` and `0006_inventory_posting_sequence.sql` using the existing migration manager before deploying this revision. Applied migrations remain unchanged. No live records are automatically imported or changed. Existing Hostinger products and earlier publication drafts remain available through their compatibility routes.

Create a local draft, select its currency, and add independently stocked variants such as 200g and 1kg. Each variant has a unique SKU and exact minor-unit price. Once variants exist, product currency cannot be changed. Publish the local product explicitly after reviewing its details/images. Publication makes it visible; it does not authorize an unsynchronized SKU to accept orders.

For each SKU, choose one of:

- **Create Hostinger SKU:** creates a dedicated physical product, retains a durable creation receipt, disables its visibility while initializing tracked stock, and saves the product/checkout-variant mapping. Synchronize afterward. The provider creates physical products published before it accepts the follow-up visibility change; application ordering stays blocked until setup is confirmed. Other provider channels remain outside this application's gate.
- **Link existing SKU:** supply only the physical Hostinger product ID. The application resolves its internal checkout reference automatically. A physical product with one tracked, known-stock variant is required. An empty local balance adopts the verified remote stock through an inventory movement. A conflicting existing local balance requires explicit reconciliation first.
- **Adopt into catalogue:** from Hostinger SKUs, create a private local product/SKU and link the current tracked balance. If linking fails after local creation, the error includes the local draft ID for recovery. Open that draft rather than creating another copy. Adoption copies product details and the SKU baseline; review and populate the separate local gallery/categories explicitly. Existing native multi-variant external products require an explicit migration plan; this revision uses one external physical product per packaged local SKU.

Mappings are unique per configured store/product/checkout-variant. An ambiguous creation receipt never permits automatic duplicate creation. Known creation IDs are retained for continuation after a setup failure.

## Stock and synchronization

The local `on_hand` column is the sellable packaged-unit balance used by this first inventory workflow. It is not a warehouse/location/bulk-material accounting model. Each SKU is independent; selling a 200g pack does not change a separate 1kg pack. Shared bulk quantities, packing conversions, warehouse reservations and shipment-based accounting require a later explicit policy.

Stock changes are posted as signed inventory movements with reason, actor, reference and balance after. Positive units receive stock; negative units remove it. Negative resulting balances and stale revisions are rejected. Reusing an adjustment reference cannot apply the movement twice. Movements use a stable posting sequence so balances remain correctly ordered even when several sales are reconciled in one transaction. Posted history cannot be updated or deleted; correct it with a new reasoned movement.

Local adjustments and price changes mark a linked SKU pending synchronization. **Reconcile and synchronize** first polls orders, then compares current remote stock with the previously confirmed baseline. If they differ, it blocks rather than restoring a stale quantity. On agreement it sends the local price/tracked quantity, preserves other currency prices, refreshes confirmed values and mirrors local publication/active state to the external item. A partial or ambiguous result is held for review and cannot be blindly retried.

**Accept reviewed quantities** requires local and tracked remote quantities to agree and unresolved pending/unpaid orders to be handled in Hostinger. Record a review reason; any return or count correction first needs an explicit local adjustment. This action records an audit review and updates the baseline without another provider stock write. Synchronization is still a separate next step. A later changed order invalidates an earlier review signature.

Local and remote writes cannot be one transaction. The management API has no established atomic stock compare-and-set guarantee. Application operations are serialized and checked, but a provider-side sale can race an external absolute-quantity update. Do not claim atomic overselling prevention; avoid independent remote stock edits and establish provider guarantees before increasing integration scale.

## Order reconciliation

Authenticated order list/detail reads are used, not browser success redirects or unverified webhooks. A mapping records a baseline of existing order lines so historical sales are not deducted twice. Later captured sales post one deduction per store/order/line reference. Pending/unpaid orders, changed quantities, inconsistent currency/price, cancellations and refunds are held for review. Refunds never automatically imply physical restocking. Missing previously observed lines also require review.

Reconciliation is request-driven before stock synchronization and eligible checkout availability, with an explicit admin Reconcile orders action. No background scheduler is installed. Full history reads are bounded to 20 list pages and 200 orders, with at most four detail reads concurrently. Incomplete/unstable/over-limit history blocks ordering and synchronization; larger stores need a verified incremental/event integration before using this implementation at scale. Provider rate limits and network failures can also temporarily block ordering. No customer email/address payloads are retained in inventory tables.

## Catalogue images and storefront

Catalogue images are stored separately in PostgreSQL. Draft/archived image bytes require an active administrator session; published images are public through `/api/catalogue/images/[id]`. URLs are application-owned paths, not provider upload tokens. The select/review/save/gallery flow supports up to ten images, main selection, removal and explicit partial-failure recovery. Editing these local images does not mutate Hostinger SKU images.

The first storefront step keeps the existing visual design: one card per published local product, active variants, a same-currency min/max range, and a mandatory explicit variant choice. Exact price appears after selection. Unsynchronized/unmapped/inactive/unavailable variants cannot order. The public catalogue does not expose exact internal stock balances; its quantity input has a request cap and the server verifies actual stock.

`GET /api/stock/availability` and `POST /api/checkout` now take local SKU UUIDs. The server resolves the permanent mapping, reconciles sales, verifies local and remote stock, public membership, currency, price and synchronization state, and sends only the resolved external variant ID to hosted checkout. Raw external IDs cannot bypass local catalogue publication. Origin checks, rate budgets, checkout receipts and trusted return URLs remain in place. No inventory changes are inferred from success/cancel redirects.

## Product and variant reference names

The business mapping is explicit:

| Local record | Hostinger reference |
| --- | --- |
| Catalogue product | Hostinger catalogue ID (`hostinger_catalog_id`, scoped by `hostinger_store_id`) |
| Packaged variant | Hostinger physical product ID (`hostinger_product_id`) |

Enter the catalogue ID in product details when available. It is an opaque association provided by the operator; the application does not invent an ID or claim to verify it through an undocumented catalogue API. A local draft can still exist without that reference. The app's own UUID primary keys remain stable.

For a packaged variant, enter/select only its Hostinger physical product ID. The app resolves its single internal checkout/stock reference automatically. There is no operator-entered Hostinger variant ID. The internal `checkout_reference_id` is retained only so provider stock/order/checkout APIs continue working.

Apply `0007_hostinger_business_references.sql` before deploying this revision. It preserves all existing mapped IDs, renames the internal columns, and adds the store-scoped catalogue reference with uniqueness checks. Existing products start with no catalogue reference until it is explicitly supplied.
