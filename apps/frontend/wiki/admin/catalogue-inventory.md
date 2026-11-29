# Independent catalogue and packaged SKU inventory

PostgreSQL owns the customer-facing catalogue: product identity, description, currency, publication state, ordered images, categories and packaged variants. `/admin/products` lists these local records. `/admin/hostinger` lists external physical items separately. The storefront reads the local catalogue even when Hostinger is unavailable; checkout availability still fails closed when the provider cannot be verified.

## Normal creation flow

Apply migrations 0005–0008 using the existing migration manager before release. Applied migrations remain unchanged. Migration 0008 adds synchronization feedback, store-bound provisioning receipts and durable gallery-copy receipts. No live records are automatically imported by a migration.

1. Create a private local product and select its currency. PostgreSQL saves the record first. The primary product list and storefront read PostgreSQL.
2. Add a variant such as 200g or 1kg, its unique SKU and exact price. Saving automatically creates a dedicated Hostinger physical product named `{product_name} - {variant_name}`, initializes tracked stock and retains the returned provider IDs. For example, Raisins and 500g become **Raisins - 500g**. Product currency is fixed after adding variants.
3. Post reasoned stock receipts and upload catalogue images. These saves attempt automatic price, stock, visibility and image synchronization after committing locally. Product/variant renames update generated physical-product names.
4. Review the saved/pending/review status. **Continue synchronization** processes up to three variants per request and up to three new images per variant. Repeat to finish larger changes. Work is request-driven; there is no background scheduler. Confirmed creations and image copies are reused.
5. Publish explicitly after reviewing details/images. Publication controls storefront visibility. Unsynchronized/unavailable variants still cannot accept application orders.

### Category automation — blocked

The intended Hostinger category is named after the local product and should contain its physical variants. The public connector and [official SDK endpoint inventory](https://github.com/hostinger/api-php-sdk/blob/main/README.md) currently expose no category/collection creation or rename API. Product updates can assign **existing** collection IDs, but cannot create categories. Automatic category creation, assignment and renaming therefore remain incomplete. The editor states this persistently; it never fabricates a category ID or silently treats an old catalogue reference as a category. A supported provider contract is needed to finish this part.

### Failures and existing records

A failed provider request does not discard a successful PostgreSQL save. Configure the Hostinger management credentials/store before retrying pending setup. An ambiguous physical-product creation is held for review and cannot be blindly repeated. A confirmed physical creation whose later stock setup fails is shown as **Created — setup incomplete**, with its ID read from the durable receipt. This differs from an unknown creation outcome. Continue setup reuses that ID; it does not create another physical product. Creation receipts are tied to their store; legacy receipts with no recoverable store association require review.

Ordinary forms no longer ask for provider IDs or require a separate Create Hostinger SKU step. The variant Hostinger panel exposes physical IDs as read-only references. Its **Recover uncertain creation** disclosure allows a verified existing physical-product ID only after a creation has an uncertain outcome. This exceptional recovery uses the existing single-checkout-item validation and unique mapping constraints.

The separate Hostinger items area retains explicit adoption for existing inventory. Adoption creates a private local record, links its verified stock baseline and preserves legacy publication recovery. Review details, gallery and categories before synchronization/publication. Existing native multi-variant provider products still need a deliberate migration plan. Existing store products are not automatically imported or rewritten.

Hostinger's physical-create endpoint publishes before the follow-up draft/stock configuration. Application ordering stays blocked until setup is confirmed; other provider channels and atomic last-unit enforcement remain outside the application guarantee.

## Stock and synchronization

The local `on_hand` column is the sellable packaged-unit balance used by this first inventory workflow. It is not a warehouse/location/bulk-material accounting model. Each SKU is independent; selling a 200g pack does not change a separate 1kg pack. Shared bulk quantities, packing conversions, warehouse reservations and shipment-based accounting require a later explicit policy.

Stock changes are posted as signed inventory movements with reason, actor, reference and balance after. Positive units receive stock; negative units remove it. Negative resulting balances and stale revisions are rejected. Reusing an adjustment reference cannot apply the movement twice. Movements use a stable posting sequence so balances remain correctly ordered even when several sales are reconciled in one transaction. Posted history cannot be updated or deleted; correct it with a new reasoned movement.

Local adjustments and price changes mark a linked SKU pending synchronization and automatically attempt it. The variant panel also retains **Reconcile and synchronize**, which first polls orders, then compares current remote stock with the previously confirmed baseline. If they differ, it blocks rather than restoring a stale quantity. On agreement it sends the local price/tracked quantity, preserves other currency prices, refreshes confirmed values and mirrors local publication/active state to the external item. A partial or ambiguous result is held for review and cannot be blindly retried.

**Accept reviewed quantities** requires local and tracked remote quantities to agree and unresolved pending/unpaid orders to be handled in Hostinger. Record a review reason; any return or count correction first needs an explicit local adjustment. This action records an audit review and updates the baseline without another provider stock write. Synchronization is still a separate next step. A later changed order invalidates an earlier review signature.

Local and remote writes cannot be one transaction. The management API has no established atomic stock compare-and-set guarantee. Application operations are serialized and checked, but a provider-side sale can race an external absolute-quantity update. Do not claim atomic overselling prevention; avoid independent remote stock edits and establish provider guarantees before increasing integration scale.

## Order reconciliation

Authenticated order list/detail reads are used, not browser success redirects or unverified webhooks. A mapping records a baseline of existing order lines so historical sales are not deducted twice. Later captured sales post one deduction per store/order/line reference. Pending/unpaid orders, changed quantities, inconsistent currency/price, cancellations and refunds are held for review. Refunds never automatically imply physical restocking. Missing previously observed lines also require review.

Reconciliation is request-driven before stock synchronization and eligible checkout availability, with an explicit admin Reconcile orders action. No background scheduler is installed. Full history reads are bounded to 20 list pages and 200 orders, with at most four detail reads concurrently. Incomplete/unstable/over-limit history blocks ordering and synchronization; larger stores need a verified incremental/event integration before using this implementation at scale. Provider rate limits and network failures can also temporarily block ordering. No customer email/address payloads are retained in inventory tables.

## Catalogue images and storefront

Catalogue images are stored separately in PostgreSQL. Draft/archived image bytes require an active administrator session; published images are public through `/api/catalogue/images/[id]`. URLs are application-owned paths, not provider upload tokens. The select/review/save/gallery flow supports up to ten images, main selection, removal and explicit partial-failure recovery. New local gallery images are copied automatically to each mapped physical product, main image first. Per-variant/image receipts prevent duplicate confirmed copies and hold ambiguous uploads for review. Provider failures preserve the gallery and display a separate synchronization warning.

The documented image API supports upload/attachment, but has no media delete/reorder operation. Local removal or a changed main image immediately affects the storefront and records that existing Hostinger copies need review; it does not claim to remove/reorder those remote copies. Deleted local images retain their attachment receipts. Uncertain attachment receipts remain blocked from automatic retry; compare the actual Hostinger gallery before recovering them. Variant-specific image assignment is deferred; each physical variant receives the product gallery.

The first storefront step keeps the existing visual design: one card per published local product, active variants, a same-currency min/max range, and a mandatory explicit variant choice. Exact price appears after selection. Unsynchronized/unmapped/inactive/unavailable variants cannot order. The public catalogue does not expose exact internal stock balances; its quantity input has a request cap and the server verifies actual stock.

`GET /api/stock/availability` and `POST /api/checkout` now take local SKU UUIDs. The server resolves the permanent mapping, reconciles sales, verifies local and remote stock, public membership, currency, price and synchronization state, and sends only the resolved external variant ID to hosted checkout. Raw external IDs cannot bypass local catalogue publication. Origin checks, rate budgets, checkout receipts and trusted return URLs remain in place. No inventory changes are inferred from success/cancel redirects.

## Product and variant references

PostgreSQL UUIDs remain the stable product/variant identities used by relationships, images, inventory and public checkout requests. Hostinger physical product IDs and internal checkout references are saved automatically after creation. Operators never enter an internal Hostinger variant ID.

The old `hostinger_catalog_id` and its store association are preserved for historical compatibility, but are no longer form fields and are not interpreted as category IDs. Category synchronization is explicitly marked unsupported until its provider API is established. No invented ID or manual catalogue reference is required to create a product.
