# Current catalogue source

The storefront now lists published PostgreSQL catalogue products and their active variants. Each card begins with a same-currency price range and requires a variant selection; exact price follows selection. Images use the application catalogue image endpoint. Public browsing does not depend on Hostinger. Stock/order confirmation still uses the mapped Hostinger SKU through server-only checks. See [catalogue and inventory operations](../admin/catalogue-inventory.md) for adoption, synchronization and reconciliation limits. Earlier provider-catalogue notes below describe the previous implementation.

# Product catalog and quick checkout

The home page (`/`) renders the live Hostinger public catalog for the configured custom sales channel on every request. Product pages are paginated in groups of 12. Prices use the store's default currency and each price's decimal precision. Product cards show the effective sale price, original price, variant selector when needed, and quantity. Catalog HTML descriptions are not injected into the page.

## Configuration

Add `HOSTINGER_SALES_CHANNEL_ID` to the existing ignored `env_files/.env.frontend` (Compose), or `.env.local` for direct Next.js execution. It is a public channel identifier, not a secret. Continue using `HOSTINGER_STORE_URL=https://jm-store.codeken.app` as the HTTPS checkout return origin. Private `HOSTINGER_API_TOKEN` remains exclusive to the server-only management provider; storefront shopping uses the public API without it.

ISSU-3 created custom channel `scha_01M8CC1PGJ7MRRKEME6J5J2BXP` on the existing store, named “JM International Exports storefront”, with URL `https://jm-store.codeken.app`. Existing Horizons and Checkout Links channels were retained. The channel ID has been added to the ignored Compose environment; recreate the frontend after rebuilding to load the code and configuration. For a direct local run, copy the channel ID into `.env.local` as well.

## Categories and admin access

ISSU-5 adds local PostgreSQL-backed category assignments and storefront category filters. Filtering is applied across all matching products from the public sales channel, then paginated; unpublished management data is not exposed. Empty categories are hidden, and stale product IDs are ignored. If category storage or indexing fails, the unfiltered catalogue remains available with a retry notice.

Manage categories and products at `/admin/login` on the deployed domain after configuring PostgreSQL, running migrations, and provisioning an account. Hostinger owns product prices and stock; categories are application-owned and do not synchronize with Hostinger collections. See [admin operations](../admin/README.md) and [connection setup](../integrations/README.md).

## Product picture gallery

Product cards show the main thumbnail first, followed by additional public-channel `images` in their provider order. Customers can choose thumbnails, use Previous/Next picture buttons, or press Left/Right while focused within the gallery. The selected thumbnail and picture count announce changes; the gallery fits mobile layouts.

Only public sales-channel images feed this gallery. Admin credentials, local drafts, and private picture-preview URLs are not queried for it. Unsafe/non-HTTPS URLs, duplicate URLs, and nonimage media are filtered. Broken displayed pictures fall back to the remaining pictures; products without usable pictures show a placeholder. Checkout and category filtering remain available independently of the gallery.

## Purchase flow

1. The server loads `/v2/channels/{id}/products` and paginates channel variants filtered to the visible product IDs. It also reads `/v2/store/{id}/metadata` for currency and payment readiness.
2. Customers select a variant and quantity. Quantities must be whole numbers from 1 to 10000, limited to available stock when inventory is managed. Only available physical/digital products without required custom fields support quick checkout in this version.
3. The browser uses the BaseApi-based `StorefrontApi` to POST one item to `/v2/channels/{id}/checkout`. It sends the variant ID and quantity, never a client-calculated price. Hostinger validates current availability and pricing.
4. The browser redirects to the returned HTTPS `checkout.hostinger.com` URL. Hostinger collects contact, delivery, shipping selection, and payment details. In-flight controls are disabled; a synchronous submission guard prevents duplicate sessions from rapid clicks. Failures keep the form available for retry.
5. Hostinger returns to `/checkout/success` or `/checkout/cancel`. Return pages are navigation destinations only; they neither verify payment nor update local stock or orders.

Hostinger permits callbacks only to active store-channel domains. Local preview uses the configured public return origin, so checkout returns to that public domain. To return to newly added pages, deploy this frontend at the configured address. Changing the address also requires updating the custom channel domain in Hostinger. No deployment was performed in ISSU-3.

## Last verified payment readiness

During ISSU-3 verification, the store reported `is_test_payment_enabled=true` and `has_payment_methods=false`. The catalog displays a test-mode notice and permits test checkout sessions. Verify current payment readiness in Hostinger before release. Live payments require the merchant to configure an appropriate payment method and disable test mode in Hostinger. When neither test mode nor live payment methods are available, Buy now is disabled. No payment or shipping settings were changed, and no order was placed during verification.

## Validation

Run from `apps/frontend`:

```sh
npm run lint
npm run typecheck
node --conditions=react-server --import tsx --test tests/*.test.ts
npm run build
```

In restricted environments where Turbopack cannot bind a local process port, the equivalent production check is `npx next build --webpack && node scripts/prepare-standalone.mjs`.

Focused tests cover currency conversion, sale prices, quantity boundaries, unsupported product configurations, variant pagination, public requests without management credentials, checkout payloads, trusted redirect destinations, and sanitized HTTP failures. Live verification created an unsubmitted checkout session; browser verification confirmed two units at ₹240 and the hosted delivery/payment page. Payment completion and shipping quotes for actual delivery addresses remain merchant acceptance checks.

Official API contracts: [Hostinger public storefront guides](https://api-ecommerce.hostinger.com/v2/llms.txt), [OpenAPI schema](https://api-ecommerce.hostinger.com/v2/docs.json), and [custom sales channels](https://docs.hostinger.com/api-reference/endpoints/ecommerce/sales-channels/create-a-sales-channel).

## Stock-aware checkout (ISSU-6)

The storefront now uses `GET /api/stock/availability?variantId=...&quantity=...` for public availability and `POST /api/checkout` for checkout initiation. Both are no-store responses. The application server validates current public channel membership, published status, supported product configuration, currency/payment eligibility, and current variant stock, then stores the confirmed observation in PostgreSQL. Private credentials and exact warehouse quantities are not returned by the public availability endpoint.

The checkout request requires a same-origin browser request, a valid `Idempotency-Key` UUID, and `{ variantId, quantity }`. Durable receipts prevent repeating a provider checkout creation after an uncertain response. The browser keeps its selection and reuses the same receipt when retrying an unconfirmed attempt. The application never decrements stock on link creation or success/cancel return.

Zero, insufficient, unknown, or untracked physical stock blocks the application's Buy now flow. API/database/provider failures fail closed, while browsing remains available. Apply migration 0004 before using the new endpoints. The availability service uses bounded public-list pagination rather than undocumented ID filters; very large catalogues can exceed its safe bound and report unavailable rather than invent availability.

A preflight check is not a reservation. Final simultaneous last-unit enforcement by hosted checkout remains unverified. The public provider channel remains separately reachable; this gate protects application-initiated checkout and does not secure that separate endpoint. Independent reservations/order synchronization would require additional lifecycle design. No live order/payment tests or stock mutations were used to verify this change.
