# Independent catalogue and packaged SKU inventory

MySQL owns the customer-facing catalogue: product identity, description, currency, publication state, ordered images, categories and packaged variants. `/admin/products` lists these local records. `/admin/hostinger` lists external physical items separately. The storefront reads the local catalogue even when Hostinger is unavailable; checkout availability still fails closed when the provider cannot be verified.

## Payment-first orders — current policy

Apply migrations `0009_payment_first_confirmation.sql` and `0010_order_payment_readiness.sql` in addition to 0005–0008. Current/new variants use `admin_confirmation`; the former `stock_required` path remains internal compatibility behavior only. The migration preserves posted movements and historical applied/baseline order decisions; it does not create any customer checkout or payment.

Customers can select a mapped published active variant and pay through Hostinger even at zero or insufficient stock. Stock-review holds do not prevent new payments. The server still verifies public membership, physical product identity, intended/current price and currency, payment configuration and checkout references. A successful eligibility response says `awaiting_confirmation`, not “In stock”. Payment-first checkout requires provider inventory enforcement to be disabled first through authorized synchronization; public reads never change that setting.

The physical product retains a quantity mirror, while Hostinger's `manage_inventory` is false. Hostinger therefore does not automatically reduce that mirror when an order is paid. MySQL remains the inventory ledger; do not inflate quantity or disable local inventory accounting to accept backorders. The last observed provider tracking mode is stored, preserving correct baseline arithmetic for older tracked orders during transition.

In **Orders**, Refresh imports the bounded authenticated Hostinger order history. New mapped paid lines are pending admin confirmation; capture alone does not deduct inventory. Payment readiness accepts `captured` or an authenticated `not_required` order whose known paid total covers its total. `not_required` without complete settled amounts remains blocked. The table shows plain payment labels and explains any disabled decision, including insufficient combined stock. The table shows product/variant/SKU, requested and current local units, unit prices, payment state and recorded decision. No customer address or email is retained in this queue.

- **Confirm:** fresh provider data must show captured payment, unchanged supported items and no cancellation/refund/return issue. All mapped lines are confirmed atomically only when combined local stock is sufficient. Record a reason. Stock posts once per order line; repeated/concurrent confirmations cannot allocate twice. Insufficient stock leaves the order pending. Provider quantity becomes pending synchronization after allocation.
- **Reject:** records an audited local rejection and reason without allocating stock. It does not refund/cancel a payment or send a message. Open the order details to track refund follow-up; issue any actual refund separately in Hostinger. See [Order management](order-management.md).

Confirmation is business approval and inventory allocation, not shipping or provider fulfillment. Shipping and fulfillment remain separate Hostinger operations. Unsupported/unmapped lines require full-order review in Hostinger. New orders appear when an admin refreshes; there is no background scheduler. Provider history remains bounded to 200 orders. Larger histories need an incremental integration before this queue can operate reliably.

The storefront and return page explain that payment precedes admin stock/delivery confirmation. Never use a browser return URL as proof of payment or confirmation.

## Normal creation flow

Apply migrations 0005–0011 using the existing migration manager before release. Applied migrations remain unchanged. Migration 0008 adds synchronization feedback, store-bound provisioning receipts and durable gallery-copy receipts. No live records are automatically imported by a migration.

1. Create a private local product and select its currency. MySQL saves the record first. The primary product list and storefront read MySQL.
2. Add a variant such as 200g or 1kg, its unique SKU and exact price. Saving automatically creates a dedicated Hostinger physical product named `{product_name} - {variant_name}`, initializes its quantity mirror and checkout policy and retains the returned provider IDs. For example, Raisins and 500g become **Raisins - 500g**. Product currency is fixed after adding variants.
3. Post reasoned stock receipts and upload catalogue images. These saves attempt automatic price, stock, visibility and image synchronization after committing locally. Product/variant renames update generated physical-product names.
4. Review the saved/pending/review status. **Continue synchronization** processes up to three variants per request and up to three new images per variant. Repeat to finish larger changes. Work is request-driven; there is no background scheduler. Confirmed creations and image copies are reused.
5. Publish explicitly after reviewing details/images. Publication controls storefront visibility. Mapped variants can accept payment after provider checkout policy and price are verified; stock availability does not block ordering.

### Category automation — blocked

The intended Hostinger category is named after the local product and should contain its physical variants. The public connector and [official SDK endpoint inventory](https://github.com/hostinger/api-php-sdk/blob/main/README.md) currently expose no category/collection creation or rename API. Product updates can assign **existing** collection IDs, but cannot create categories. Automatic category creation, assignment and renaming therefore remain incomplete. The editor states this persistently; it never fabricates a category ID or silently treats an old catalogue reference as a category. A supported provider contract is needed to finish this part.

### Failures and existing records

A failed provider request does not discard a successful MySQL save. Configure the Hostinger management credentials/store before retrying pending setup. An ambiguous physical-product creation is held for review and cannot be blindly repeated. A confirmed physical creation whose later stock setup fails is shown as **Created — setup incomplete**, with its ID read from the durable receipt. This differs from an unknown creation outcome. Continue setup reuses that ID; it does not create another physical product. Creation receipts are tied to their store; legacy receipts with no recoverable store association require review.

Ordinary forms no longer ask for provider IDs or require a separate Create Hostinger SKU step. The variant Hostinger panel exposes physical IDs as read-only references. Its **Recover uncertain creation** disclosure allows a verified existing physical-product ID only after a creation has an uncertain outcome. This exceptional recovery uses the existing single-checkout-item validation and unique mapping constraints.

The separate Hostinger items area retains explicit adoption for existing inventory. Adoption creates a private local record, links its verified stock baseline and preserves legacy publication recovery. Review details, gallery and categories before synchronization/publication. Existing native multi-variant provider products still need a deliberate migration plan. Existing store products are not automatically imported or rewritten.

Hostinger's physical-create endpoint publishes before the follow-up draft/stock configuration. Application ordering stays blocked until setup is confirmed; other provider channels and atomic last-unit enforcement remain outside the application guarantee.

## Stock and synchronization

The local `on_hand` column is the sellable packaged-unit balance used by this first inventory workflow. It is not a warehouse/location/bulk-material accounting model. Each SKU is independent; selling a 200g pack does not change a separate 1kg pack. Shared bulk quantities, packing conversions, warehouse reservations and shipment-based accounting require a later explicit policy.

Stock changes are posted as signed inventory movements with reason, actor, reference and balance after. Positive units receive stock; negative units remove it. Negative resulting balances and stale revisions are rejected. Reusing an adjustment reference cannot apply the movement twice. Movements use a stable posting sequence so balances remain correctly ordered even when several sales are reconciled in one transaction. Posted history cannot be updated or deleted; correct it with a new reasoned movement.

Local adjustments and price changes mark a linked SKU pending synchronization and automatically attempt it. The variant panel also retains **Reconcile and synchronize**, which first polls orders, then compares current remote stock with the previously confirmed baseline. If they differ, it blocks rather than restoring a stale quantity. On agreement it sends the local price/quantity mirror and selected enforcement policy, preserves other currency prices, refreshes confirmed values and mirrors local publication/active state to the external item. A partial or ambiguous stock write is held for review and cannot be blindly retried. For payment-first variants, stock-review state alone does not block checkout when fresh price/publication and provider enforcement checks pass.

**Accept reviewed quantities** requires local and tracked remote quantities to agree and unresolved pending/unpaid orders to be handled in Hostinger. Record a review reason; any return or count correction first needs an explicit local adjustment. This action records an audit review and updates the baseline without another provider stock write. Synchronization is still a separate next step. A later changed order invalidates an earlier review signature.

Legacy tracked-stock synchronization and local/remote writes cannot be one transaction. The management API has no established atomic stock compare-and-set guarantee. Application operations are serialized and checked, but a provider-side sale can race an external absolute-quantity update. Do not claim atomic overselling prevention; avoid independent remote stock edits and establish provider guarantees before increasing integration scale.

## Order reconciliation

Authenticated order list/detail reads are used, not browser success redirects or unverified webhooks. A mapping records a baseline of existing order lines so historical sales are not deducted twice. For the current payment-first policy, captured sales enter the confirmation queue and only explicit admin confirmation posts a deduction per store/order/line reference. The older stock-required path still reconciles captured sales automatically. Pending/unpaid orders, changed quantities, inconsistent currency/price, cancellations and refunds are held for review. Refunds never automatically imply physical restocking. Missing previously observed lines also require review.

Reconciliation is request-driven before stock synchronization and eligible checkout availability, with an explicit admin Reconcile orders action. No background scheduler is installed. Full history reads are bounded to 20 list pages and 200 orders, with at most four detail reads concurrently. Incomplete/unstable/over-limit history blocks ordering and synchronization; larger stores need a verified incremental/event integration before using this implementation at scale. Provider rate limits and network failures can also temporarily block ordering. No customer email/address payloads are retained in inventory tables.

## Product anchor

Every local product gets a dedicated Hostinger physical product on its next save or synchronization, including before any variants exist. This anchor mirrors the product name, description and gallery, remains a draft with tracked zero stock, and never supplies a checkout mapping. A minimal positive creation price satisfies the provider's API; customers order only through the separate variant products. The admin overview shows the anchor ID and setup status. The Hostinger items list labels anchors and links back to their owning local product. Anchors cannot be adopted as purchasable SKUs or edited through the external product editor.

Migration 0014 adds dedicated receipts without reinterpreting the historical `hostinger_catalog_id` reference. A creation intent is committed before the provider request and a confirmed remote ID is retained before follow-up setup. Interrupted setup resumes with that ID. An uncertain creation without an ID requires operator review and deliberate receipt recovery; it is never automatically created again. Existing products are backfilled on demand rather than by an unattended bulk operation. Categories and variant SKU mappings keep their existing ownership and behavior.

## Catalogue images and storefront

Catalogue images are stored separately in MySQL. Draft/archived image bytes require an active administrator session; published images are public through `/api/catalogue/images/[id]`. URLs are application-owned paths, not provider upload tokens. The select/review/save/gallery flow supports up to ten images, main selection, removal and explicit partial-failure recovery. New local gallery images are copied automatically to the anchor and every mapped physical product, main image first. Per-target/image receipts prevent duplicate confirmed copies and hold ambiguous uploads for review. Primary-picture changes fan out concurrently to all linked variants and the anchor in the same synchronization run, including products with more than three variants. Each target retains its own result; one failure does not undo successful targets. Secondary gallery uploads remain bounded to three total attachments per target per run. Switching back to an earlier primary picture is supported. Provider failures preserve the gallery and display a separate synchronization warning.

The documented image API supports upload/attachment, but has no media delete/reorder operation. A primary-picture change uses the documented attachment endpoint with `is_thumbnail=true`; selecting an already attached gallery image may create another remote copy. Local removal immediately affects the storefront and records that existing Hostinger copies need review; it does not claim to remove/reorder those remote copies. Deleted local images retain their attachment receipts. Uncertain attachment receipts remain blocked from automatic retry; compare the actual Hostinger gallery before recovering them. Variant-specific image assignment is deferred; each physical variant receives the product gallery.

The first storefront step keeps the existing visual design: one card per published local product, active variants, a same-currency min/max range, and a mandatory explicit variant choice. Exact price appears after selection. Unmapped/private/inactive/invalid-price variants cannot order. Zero or insufficient stock does not block mapped payment-first variants. The public catalogue does not expose exact internal stock balances; its quantity input has a request cap and the server verifies actual stock.

`GET /api/stock/availability` and `POST /api/checkout` now take local SKU UUIDs. The server resolves the permanent mapping, reconciles sales, verifies public membership, currency, price and checkout-policy readiness (plus stock only for the legacy stock-required path), and sends only the resolved external variant ID to hosted checkout. Raw external IDs cannot bypass local catalogue publication. Origin checks, rate budgets, checkout receipts and trusted return URLs remain in place. No inventory changes are inferred from success/cancel redirects.

## Product and variant references

MySQL UUIDs remain the stable product/variant identities used by relationships, images, inventory and public checkout requests. Hostinger physical product IDs and internal checkout references are saved automatically after creation. Operators never enter an internal Hostinger variant ID.

The old `hostinger_catalog_id` and its store association are preserved for historical compatibility, but are no longer form fields and are not interpreted as category IDs. Category synchronization is explicitly marked unsupported until its provider API is established. No invented ID or manual catalogue reference is required to create a product.

Empty/whitespace-only local descriptions are omitted from Hostinger physical creation and metadata updates. Hostinger rejects an explicit empty string (observed HTTP 400) and null (observed HTTP 422). Local blank descriptions remain blank; an omitted update preserves existing remote description text. Use Store Manager to clear existing remote text. Confirmed creation IDs remain durable during later setup failures.
