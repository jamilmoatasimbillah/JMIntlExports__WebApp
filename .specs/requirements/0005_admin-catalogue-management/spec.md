# ISSU-5: Admin login and catalogue management

## Outcome

Provide a private administration area for JM International Exports with login and management of product categories, products, prices, and basic stock. Keep the public catalogue and hosted checkout delivered in ISSU-3 working.

The user accepted the feasibility assessment and requested specification files. This document defines the implemented scope. Local verification is recorded in progress.md; deployment and production account provisioning remain separate operational work.

## Scope

- Admin email/password login, logout, and protected administration routes.
- Flat product categories with creation, renaming, assignment, and deletion.
- Searchable, paginated product lists; create and edit physical products, manage draft/published/archived status, and archive products.
- Existing variant prices, stock quantities, and stock-tracking settings.
- Responsive, accessible screens with validation, loading, empty, error, and saved states.

## Ownership and integration decisions

Use Hostinger Ecommerce as the authoritative source for product metadata, variant prices, and available stock. Read current values from Hostinger when editing and after saving. Do not create a competing PostgreSQL inventory balance or decrement stock during checkout redirects.

Use the existing PostgreSQL application database for admin accounts, sessions, and application categories linked to Hostinger product IDs. Categories are local storefront groupings; they are not advertised as synchronized with Hostinger Store Manager collections. This follows the accepted recommendation and avoids relying on unverified collection CRUD endpoints.

Product collection assignment is supported by Hostinger's product update API, but dedicated category/collection creation, renaming, listing, and deletion were not found during discovery. Revisit native collection integration in a later requirement if those endpoints become available.

All management API requests originate on the server through a BaseApi-based provider with the configured store ID. Keep the existing public sales-channel provider for customer catalogue and checkout operations. The application has its own admin identity; Hostinger account credentials are not admin login credentials.

## User journeys

### Login and access

An administrator visits `/admin/login`, enters email and password, and reaches `/admin/products` after successful authentication. Invalid credentials produce a generic error. Anonymous visits to admin screens redirect to login; unauthorized data requests fail without disclosing catalogue management data. Logout invalidates the session and returns to login.

Provide one admin role and an operator-run command to provision the first administrator or reset a password. Provisioning must accept secrets through a hidden prompt or another non-logged secure channel. No default password, public registration, emailed reset flow, account-management UI, or Hostinger sign-in integration is required.

### Categories

At `/admin/categories`, administrators create a category with a display name and unique slug, rename it, and manage product membership. A product can belong to multiple categories; uncategorized products remain valid. Deleting a category requires confirmation, removes assignments, and never deletes products. Categories with no published products are omitted from public filtering.

Expose these same category assignments as optional filters on the existing public catalogue. Filtering must work across the matching catalogue, not only the loaded page, and retain the existing public visibility rules. Products still appear in the unfiltered catalogue when category data is unavailable; show a recoverable filter error instead of presenting an empty store.

### Products

At `/admin/products`, show name, thumbnail where available, status, price or price range, and stock-tracking summary. Support text search, pagination, and status filters. Open a product to edit its name, description, status, category membership, and existing variant prices/stock. Existing digital products can be listed; unsupported edit configurations must be identified clearly.

Save new physical products as private local drafts with name, optional description, positive initial price in the store currency, and an optional picture. Draft changes do not call Hostinger product creation. Publish product is a separate confirmed action. The provider creates the product live and then attaches its saved picture; those operations are not atomic. Use archive to retire a published product; permanent deletion is excluded.

Hostinger product changes and local category assignments are separate writes. Report their outcomes separately, preserve unsaved work when one fails, and allow retry of the failed portion without repeating a successful product creation.

### Prices and stock

Show each existing variant by title/SKU. Edit prices in the currency's normal display units, convert exactly to integer minor units on the server, and preserve all untouched currency entries. Allow a zero variant price where Hostinger supports it; initial physical-product creation requires a positive price.

Edit stock as nonnegative whole units and enable/disable stock tracking. Display untracked stock distinctly from zero available stock. Reload after saves and show confirmed values; a checkout or another operator may change stock independently.

## Authentication and security design

- Hash passwords with a maintained password-hashing library; never persist plaintext credentials.
- Use opaque, cryptographically random sessions. Store only token hashes server-side, with account linkage and an absolute expiry of eight hours.
- Use HttpOnly, SameSite=Lax cookies, Secure in production, scoped to the application. Rotate sessions on login; revoke on logout and password reset.
- Validate authorization on every protected server read/write. Navigation guards alone are insufficient.
- Reject cross-origin state-changing requests and apply shared, bounded login throttling that also works across application workers.
- Avoid caching authenticated pages or responses in shared/public caches. Never log passwords, session tokens, Hostinger tokens, or raw secret-bearing provider errors.

## Data and persistence

Add versioned, repeatable migrations for admin accounts, sessions, categories, and category/product links. Enforce unique normalized admin emails and category slugs, appropriate foreign keys for local entities, and unique membership pairs. Store Hostinger product IDs as external references; do not copy the full catalogue into a second source of truth. Handle stale/deleted external product references without breaking category pages.

Use the existing PostgreSQL connection and preserve all infrastructure services. Deployment must provide a reachable configured database for admin sessions and categories; the connection foundation alone does not prove production connectivity. Document migration, provisioning, password reset, and session cleanup commands.

## Exclusions

Multiple roles, public admin registration, two-factor authentication, email delivery, advanced warehouse/batch/lot tracking, stock movement ledgers, purchase orders, reservations, order/payment synchronization, bulk imports, variant creation/deletion, digital product creation, published-picture deletion/reordering, permanent product deletion, deployment, and live store mutations during implementation verification.

## API evidence from discovery (2026-11-27)

- [Product operations](https://github.com/hostinger/api-php-sdk/blob/main/docs/Api/EcommerceProductsApi.md): list/search, physical creation, metadata/status updates, collection membership.
- [Variant operations](https://github.com/hostinger/api-php-sdk/blob/main/docs/Api/EcommerceProductVariantsApi.md): prices, inventory quantities, and tracking. A price update replaces the submitted variant's complete price list.
- [Authentication](https://docs.hostinger.com/api-reference/overview): private bearer token for integration calls.

Recheck authoritative operation schemas before implementation; remote support and payload contracts may change.

## Migration manager follow-up

Extend the existing SQL runner with dedicated create/status/check/run commands, ordered migration generation, SHA-256 integrity checks, transactional execution under an advisory lock, and clear failures for missing/edited/out-of-order migrations. Retain `admin migrate` as an alias. Status/check must not mutate the database. Legacy applied rows without checksums require explicit operator adoption before new changes; never silently certify historical contents. Keep migrations forward-only, as already specified; no automatic schema synchronization or destructive rollback is introduced.

## Documentation reconciliation

Update current project documentation and frontend mappings to match the delivered application: public catalogue/checkout, private admin routes, PostgreSQL-backed identity/categories, migration manager commands and rollback limits, supported PG connection variables, local origin/port differences, and production provisioning requirements. Preserve prior issues' historical delivery records.

## Separate operating guides

Maintain distinct durable guides for admin management and migration management. Admin documentation owns login, account creation/reset/cleanup, sessions, and catalogue operations. Migration documentation owns schema setup, connection options, generation/status/check/run, integrity/legacy adoption, transaction rollback, and recovery. Link each guide from setup/deployment entry points and include both in the source package.

## Product pictures and explicit publishing

New products must remain unpublished until an administrator explicitly chooses Publish product. Hostinger's physical creation endpoint publishes immediately, so save new products as PostgreSQL-backed local drafts. Drafts include product details, price/store currency, and an optional product image kept in PostgreSQL until publication; do not silently create remote products while saving drafts. Show local drafts separately in admin product lists. Publishing creates the Hostinger product exactly once via durable receipts, then attaches any saved draft image. Handle partially completed publication with the known remote ID; do not recreate a product on image failure or ambiguous responses. Hostinger creation and image attachment are separate operations, so disclose that the product becomes public before the picture finishes attaching. Existing product image uploads use Hostinger's signed upload/scan/attach flow, optionally making the new image primary. Validate JPEG/PNG/GIF/WebP content and size (15 MiB maximum) on the server, keep credentials/signed upload fields server-only, and refresh product images after attachment. Published-picture deletion/reordering and scheduling remain excluded; the multiple-picture follow-up adds private draft removal.

## Multiple product pictures and storefront gallery

Extend local drafts to an ordered collection of up to ten pictures, with one main picture. Allow multi-selection (up to ten files per batch), preview each file, choose the draft's main picture, and remove draft pictures before publication. Transfer each file separately to preserve the existing per-request size limit. Persist/track attachment state per picture; publication/retry must skip confirmed attachments and never recreate products. Preserve existing single draft pictures and uncertain states through migration 0003. Published picture deletion/reordering remains excluded.

The public storefront must load gallery images only from the public sales-channel response, show the main picture first, and provide thumbnail selection, previous/next controls, accessible keyboard navigation and picture-count feedback. Deduplicate URLs, reject unsafe/nonimage entries, and handle missing/broken pictures without breaking checkout. Keep explicit publication and existing private preview access controls.

## Startup connection diagnostics

Log read-only connectivity results for PostgreSQL, the public Hostinger sales channel, and Hostinger catalogue management when each Node.js server starts. Failures must be visible without stopping the public server. Never print connection settings, credentials, raw provider errors, or response data; do not probe unrelated infrastructure or perform writes.

## Closure

Completed at the user's request on 2026-11-28. Implementation and local verification are complete, including subsequent migration management, multiple pictures, explicit publication, customer gallery, and startup diagnostics. See [issue summary](issue.md), [pull request description](pull-request.md), and [verification record](progress.md). Production deployment, database release setup, real administrator provisioning, and live payment verification remain separate operational work.
