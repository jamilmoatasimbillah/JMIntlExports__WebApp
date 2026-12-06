# Admin management

Current catalogue/inventory ownership is documented in [Independent catalogue and packaged SKU inventory](catalogue-inventory.md). MySQL now owns product listings, variants, images and inventory history; Hostinger holds mapped physical checkout SKUs. Product/variant saves automatically provision physical products and copy saved galleries. Category creation remains blocked by the missing documented provider API; see the independent-catalogue guide. The current storefront takes payment before admin stock confirmation; use Orders to approve inventory allocation or record rejection. Apply migrations 0005–0011 before deploying this revision. Earlier ISSU-5/ISSU-6 operating notes below remain useful for legacy remote/draft recovery, but the independent-catalogue guide takes precedence where ownership differs.

Order details, timeline provenance and refund follow-up instructions are in [Order management](order-management.md). Refund progress is tracked locally; actual refunds are processed externally.

## Configuration

The login path is `/admin/login` on the application's domain:

| Environment | Login address | ADMIN_ORIGIN |
| --- | --- | --- |
| Direct Next.js development | `http://localhost:3000/admin/login` | `http://localhost:3000` |
| Compose proxy | `http://localhost:7880/admin/login` | `http://localhost:7880` |
| Deployed site | `https://your-domain/admin/login` | `https://your-domain` |

If deployed at the configured store address, the login URL is `https://jm-store.codeken.app/admin/login`. Uploading the source ZIP alone does not enable login: database connectivity, applied migrations, and an operator-created account are required.

The admin area uses its own accounts; a Hostinger account password or API token is never entered into the login form.

Set server-only configuration in the local ignored environment file or your application host's environment settings:

| Variable | Purpose |
| --- | --- |
| `ADMIN_ORIGIN` | Exact browser origin of the application, e.g. `http://localhost:3000` locally or the application's HTTPS origin in production. No path. State-changing admin requests must match this origin. |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | Existing application MySQL connection; use `jmintl_backend_db`. The application host must be able to reach this database. |
| `HOSTINGER_API_TOKEN` | Private management API bearer token, server-only. |
| `HOSTINGER_STORE_ID` | Explicit store ID from ISSU-2. |
| `HOSTINGER_SALES_CHANNEL_ID` | Existing public custom channel; used for store currency and public catalogue visibility. |
| `HOSTINGER_STORE_URL` | Existing HTTPS checkout return address. |

The connection configuration uses the five `PG*` variables above. `DATABASE_URL` is not currently supported; supplying that URL alone does not configure the app or migration manager. For a copyable environment example and host-versus-Compose settings, see [connection configuration](../integrations/README.md).

Production login requires HTTPS and uses a Secure, HttpOnly, SameSite=Lax host-only session cookie. Local development uses the corresponding non-Secure cookie. Sessions expire eight hours after login. Logout and operator password reset revoke sessions. Passwords use Node's scrypt with random 32-byte salts, N=32768, r=8, p=3, and 64-byte derived keys; only hashes are stored. Session token hashes are stored in MySQL.

There is no public registration, default password, emailed reset, or user-management screen. Only the admin role exists. Login throttling is shared in MySQL: five attempts per normalized email and 100 globally per 15-minute window. Successful attempts count too. After reaching the limit, wait for the window to expire. The global gate also limits attempts using changing email addresses.

Next.js development Server Function argument logging is disabled in `next.config.mjs` so login passwords are not printed. Keep this setting when debugging authentication.

## Account management

Before provisioning accounts, configure MySQL and apply the schema using the separate [migration management guide](../migrations/README.md). Migration execution does not create an administrator account. Account commands need the source package, installed dependencies, and access to that same database; the HTTP runtime uses standalone output.

Run account commands from `apps/frontend/` with Node.js 22 or 24. For local host commands using the Compose environment:

```sh
npm run admin -- create --email admin@example.com --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
npm run admin -- reset --email admin@example.com --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
npm run admin -- cleanup --env-file ../../env_files/.env.frontend --mysql-host 127.0.0.1
```

For direct Next.js configuration, use `--env-file .env.local` and omit the host override. Existing process environment variables take precedence over loaded file values; `--mysql-host` explicitly overrides either source.

On a deployed server, supply its database environment and omit the local env-file and host override:

```sh
npm run admin -- create --email admin@example.com
npm run admin -- reset --email admin@example.com
npm run admin -- cleanup
```

Replace the example email with the intended administrator address. Run `create` only for a new account; it refuses duplicate emails. Creation and reset prompt twice for a hidden password of 12–256 characters. Never put passwords in command arguments or files. `reset` requires an existing account and revokes all its sessions in the same transaction.

`cleanup` removes expired sessions and login-attempt records older than one day; run it as an operator as needed. Creation receipts intentionally survive cleanup to prevent accidental duplicate product creation. The `admin migrate` compatibility alias is documented with the [migration commands](../migrations/README.md#commands).

A local workstation database is not automatically reachable from a hosted application. Complete database setup before using admin access. No production accounts are provisioned by source packaging or application startup.

## Catalogue behavior

- Categories are local storefront groupings with unique slugs. Products can have multiple assignments or none. Deleting a category removes assignments and keeps products.
- Assignments are saved separately from product details. If assignment fails, retry that save on the same product. Products and categories do not participate in a shared transaction across Hostinger and MySQL.
- Public filters intersect assignments with the public sales channel and paginate across all matching public products. Private drafts and archived products are never loaded through the management API into the storefront. Stale external product IDs are ignored in public filters.
- When category storage or indexing is unavailable, the unfiltered public catalogue still loads and shows a recoverable category warning. Public indexing is bounded at 20,000 products; exceeding the bound falls back to the unfiltered catalogue.
- New products are saved as private local drafts. Add details and a picture, save your changes, then choose Publish product and confirm. Saving or editing a draft never creates a Hostinger product. Categories and detailed variant stock/prices are managed on the published product. Existing nonphysical products are listed, but their metadata/prices/stock are edited through Hostinger Store Manager.
- Existing descriptions are preserved by default because the management list endpoint omits them. A nonempty explicit replacement overwrites the entire remote description. Empty or whitespace-only descriptions are omitted from Hostinger creation/update requests because the provider rejects them; updates preserve existing remote text. Clear an existing remote description in Hostinger Store Manager.
- Prices use exact integer minor units and the currency's precision. Every variant save preserves the full set of currency entries. A blank sale price clears the sale; a specified sale must be lower than the regular price. Initial product prices must be positive.
- Stock quantities are nonnegative whole units up to 2,147,483,647. Untracked stock is different from a tracked quantity of zero. Hostinger owns stock; the application does not maintain balances, reservations, warehouses, or order synchronization.

## Drafts, pictures, and publishing

Apply migrations through `0003_draft_picture_gallery.sql` using the [migration manager](../migrations/README.md) before deploying this version. Product lists show local drafts and publication follow-up separately from Hostinger's catalogue. Local drafts live at `/admin/drafts/{id}` and are never included in public shopping results.

1. Choose New physical product, enter the name/description/positive price, and optionally select up to ten pictures.
2. Choose Save draft. Details and draft pictures are stored in MySQL without creating a remote product. Files are saved one at a time. If a batch stops partway through, open the saved draft to review which pictures were saved before selecting the remaining files; do not create another draft copy.
3. Review or edit the draft. Save detail changes before publishing. A draft holds up to ten pictures. Adding pictures appends them. Use Make main picture to choose its cover, and Remove to discard an unwanted draft picture before publication. Removing the main picture selects the first remaining picture. Draft previews require an active admin session and are served with private/no-store caching.
4. Choose Publish product and confirm. This is the only new-product workflow that creates a live Hostinger product. Hostinger's creation endpoint publishes immediately, so saved pictures attach after creation, one per server request. The interface reports remaining pictures and continues while the page stays open. The product can briefly be visible without all its pictures, or remain incomplete if attachment fails; creation and attachment are not atomic.
5. After success, the published product editor opens. Use it for category assignments, variant inventory/prices, and additional pictures.

For an existing physical product, open its management page and use Upload product pictures and select up to ten files per batch. JPEG, PNG, GIF, and WebP files from 1 byte through 15 MiB are accepted. The server checks MIME and file signatures; Hostinger scans/validates attachments before adding them to its CDN. SVG/HEIC and mismatched formats are rejected. There is no image resizing or conversion. Published picture deletion/reordering is outside this change; private draft pictures can be removed before publishing.

Uploads show a local selection preview. Keep Use the first selected picture as main picture selected to make that upload the product thumbnail. Remaining pictures in the batch are gallery additions; clear the option to keep the existing main picture. Existing pictures remain present. The editor reloads the gallery/main picture after a confirmed attachment. The selected draft main picture is attached first as the main picture; the other draft pictures follow as gallery additions.

The server requests a signed multipart upload grant, posts the file to the verified Hostinger quarantine bucket, and calls the scan/attach endpoint with its object name. Neither management tokens nor signed upload fields are sent to the browser. The application caps individual files at 15 MiB even when a provider grant allows more. Next.js Server Actions accept 16 MiB request bodies to leave room for form metadata. Any upstream hosting/proxy body limits must permit the same request size; a 413 response means the request was rejected before the upload handler. The existing local proxy already allows larger bodies. Uploads use a bounded 60-second storage request timeout; do not blindly retry after a lost attachment response.

Private picture bytes are persisted in MySQL for drafts and released individually after confirmed attachment. Picture metadata and states are retained to make retries safe. Include these bytes in normal database capacity planning/backups. Published pictures remain in Hostinger's CDN; no application filesystem storage or new storage service is required.

## Save failures and concurrency

The server reloads the product/variants immediately before a mutation and compares them with the version opened by the administrator. A detected change is rejected until the administrator reloads. Successful writes are read back before the interface reports completion.

The provider exposes no conditional-write contract verified by this implementation. A stock/order update can still occur between the read and write. Description changes are not detectable in summaries. This is basic stock administration with a documented remaining race; it is not an atomic warehouse ledger or reservation system.

Publication requests use the draft ID as a durable creation receipt. The server records the resulting Hostinger product ID before attaching saved pictures. A retry with a known product ID only finishes remaining pictures, skipping every attachment already confirmed; it cannot create a second product. Per-draft locks reject concurrent publishers, and details/pictures cannot be changed once publication has started.

If a picture transfer fails before attachment, the draft retains pending pictures and the known remote ID so Retry picture attachment can finish the remaining work. Per-picture states and released bytes record confirmed progress even if a later picture fails. If an attachment response is lost, or the process stops while attachment is in progress, review the published product's gallery before another upload; the app does not repeat an uncertain attachment. When remote creation itself has an uncertain outcome, an operator must locate the actual product in Hostinger and reconcile its receipt/draft mapping. Do not delete pending/uncertain receipts or create another copy blindly.

Provider requests have bounded timeouts and no automatic mutation retries. HTTP 429 responses show Retry-After when available; wait before manually retrying. Failed or lost write responses can mean that Hostinger accepted the change: reload before retrying. Management secrets and raw provider errors are not returned to browsers.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

The database integration test is skipped by default. To run it, create a disposable MySQL database named exactly `issu5_test`, apply migrations to it, and supply its connection variables with `ADMIN_TEST_DATABASE=1` when running `npm test`. The test truncates only that explicitly opted-in database's admin/category tables. All Hostinger writes in tests are mocked. Never point it at application data.

Browser verification used a disposable database for category writes and read-only access to the configured Hostinger store. Live product creation, price changes, and stock changes were not performed.


Batch selection is limited to ten files by this application, with a ten-picture total limit on private drafts; this is not a claim about Hostinger's maximum product gallery size. Each file is sent in a separate request, preserving the 15 MiB per-file and 16 MiB request limits. Partial uploads retain the not-yet-confirmed selection for review/retry. An uncertain response disables another upload until you reload and review saved pictures; successful files are not silently resubmitted.

## Stock availability (ISSU-6)

Apply migration `0004_variant_stock_snapshots.sql` before deploying this version. Hostinger remains the stock authority; MySQL stores a per-store/per-variant snapshot with quantity, tracking, provider availability, last successful check, and refresh outcome. It is not a local reservation or editable balance. Stock snapshots refresh on availability reads, immediately before checkout, and after confirmed admin stock changes. A local refresh failure after a remote save is reported separately; do not repeat a successful stock mutation to repair the snapshot.

Physical products require enabled stock tracking and a known sufficient quantity to order from this application. Set the actual quantity and enable tracking in the product's variant editor; publishing alone does not make stock available. Unknown and untracked physical stock block checkout. Digital products retain their provider-defined tracking behavior.

Public commerce requests have database-backed global budgets (120 availability checks and 20 checkout attempts per minute). Checkout validates the browser Origin against `ADMIN_ORIGIN`; retain that setting for the storefront origin. Return URLs still use the configured HTTPS `HOSTINGER_STORE_URL`.

## Admin tables and navigation (ISSU-6)

Products has separate Catalogue and Drafts & publication follow-up views. Catalogue search/status/page state and draft name/state/page state are kept in the URL; opening a record and returning to Products preserves that context. Drafts are queried in pages of 25 and classified using durable publication receipts, including uncertain creation without a known product ID. A recovery record is not another unpublished product. Draft editors block fresh publication when a receipt needs reconciliation.

The catalogue uses provider pagination/default order. Listed variant counts, prices, and stock summaries are explicitly partial where completeness cannot be established; open the product for all variants. Stock summaries distinguish tracked zero, positive, unknown, invalid, and untracked quantities and never add different SKUs into one stock balance. Price ranges are separate per currency.

Categories uses full-collection name/slug search and name sorting before pages of 25. Its counts are local membership links, not published-product totals. Edit/create dialogs support field validation, Cancel, Escape, and focus restoration. Delete retains its confirmation and never deletes a product.

Product detail keeps metadata, category, picture, and variant saves separate. Pricing & inventory is a read-only comparison table; Edit opens one variant form with currency-aware validation. Unknown quantities are blank rather than zero. Unsaved forms warn on ordinary in-app link navigation and browser close when supported; browser history navigation and forced termination cannot always be intercepted. Mobile tables retain horizontal scrolling for comparisons, and the navigation rail becomes a modal menu.

### Product forms and image workflow

Product, draft, and creation pages now share a compact header, main editing column, supporting overview/publication panels, and consistently placed section actions. Detail, category, image, and publication operations retain separate save boundaries. Descriptions are shown as safe text before an explicit replacement; visibility remains separate from stock eligibility.

Images follow Select → Review → Save/upload → Saved gallery. The picker states formats, file-size limits, and remaining private-draft capacity. Selected filenames/previews are queued separately from saved images, with Clear selection before sending. Drafts show capacity out of ten; the first image is initially main and can be changed in the private gallery. Published image uploads offer an explicit first-selected-as-main checkbox. Saved tiles show main status and attachment/review state; unavailable previews have a fallback. Removal and main-selection controls are offered only for private drafts. Published removal/reordering remain unsupported.

Known failed uploads retain only the remaining queue. Ambiguous uploads disable further attempts until the saved gallery is reviewed. Completed files are not blindly uploaded again. Double submission is guarded synchronously as well as by the pending UI. `npm run test:ui` covers rendered image queue/capacity/error states and private versus published gallery controls without contacting the store.

## Test products in a shared Hostinger store

All app environments default to test unless `APP_ENV` is exactly `production`. New test products and legacy drafts get a permanent `[TEST] ` name prefix. Their SKUs use `TEST-`. The form displays the fixed prefix separately; removing it in a crafted save request cannot remove it from stored or synchronized data. Existing recognized test records retain test ownership even after an environment switch. Unmarked historical products remain production. Categories created by a test app also receive test names/slugs.

The app imports mapped orders using their saved SKU ownership. Test orders are labeled `[TEST]` in Orders; mixed test/production orders and orders containing unknown lines are held for review. Those holds cannot be cleared through stock review, order confirmation/rejection or refund updates. Inventory movements inherit the immutable SKU ownership. Test mode cannot modify production catalogue stock or refund progress. Test-only purchases carry the marked product titles/SKUs into Hostinger order line items.

**App test labels do not enable Hostinger's native test-payment status and do not prevent real charges.** The shared store's configured payment methods still apply. Use Hostinger's test-payment facility when making a payment test; changing that shared setting affects store shoppers and is not done by the app. Native Hostinger order status remains provider-controlled. Unknown or removed external markers cause review/rejection rather than automatic retagging of a production item.
