# Storefront and cart

The public storefront reads published MySQL catalogue products and active variants within the current `APP_ENV`. Browsing does not require Hostinger. Product-specific images use the existing public catalogue image endpoint and retain primary-image/anchor ordering. Original illustrative homepage imagery is documented in [hero images](hero-images.md).

## Shopping journey

- `/`: a dry fruit/produce homepage with retail/B2C and business/B2B information, a preview of up to four published products, and an Explore all products link.
- `/products`: the complete published catalogue with category filtering and pagination. Cards show price ranges and available variants and link to details. No ordering controls or live stock calls are mounted per card.
- `/products/[productId]`: gallery, description, exact variant prices, independent quantity fields, and Add selected variants to cart. Zero means unselected. Whole quantities are limited to 10000 per variant. Invalid/unpublished/wrong-environment products are not public.
- `/cart`: editable variant lines, removal, unit/line prices, subtotal, refresh/retry, and one hosted checkout. Different variants remain separate; repeat additions merge quantity for the same local variant ID. Maximum 20 distinct variants per cart.

Categories and pagination remain in browsing URLs. Details links carry this context so Back to collection restores it. Unsupported or unknown availability blocks ordering while browsing remains available.

## Cart state and loading

React Context in the public route-group layout retains cart state across public navigation. Browser storage keeps a versioned, environment-specific guest cart for up to 30 days from its last edit, containing only IDs, quantities, and a saved timestamp. It contains no authoritative prices or customer/payment data. Storage failures permit in-memory use and display a warning.

The initial render announces restoration rather than displaying an empty cart. After restoration, `POST /api/cart/review` refreshes public names, images, prices, and local eligibility. Removed/inactive products remain visible as unavailable lines for removal. Async responses are ignored after newer edits/navigation. A failed refresh preserves shopping intent and provides Retry.

Adding selected variants validates the merged cart with live availability checks. If any line fails, no selected items are added and input values are retained. Cart additions are not reservations.

## Checkout

`POST /api/checkout` accepts either the existing single-variant input or a cart containing variant IDs, quantities, and reviewed unit amounts/currencies. Client amounts are comparison values only. The server resolves current public products/prices, validates every line and existing stock/admin-confirmation policies, and blocks unavailable lines, changed prices, mixed currencies, invalid mappings, unsafe totals, and stale stock observations.

The existing server-only mapping converts local variants to Hostinger variants. A single `/v2/channels/{sales_channel_id}/checkout` call sends all line items and the existing configured HTTPS success/cancel return origin. The official [public API schema](https://api-ecommerce.hostinger.com/v2/docs.json) supports up to 100 provider items with quantities 1–10000; this application deliberately limits carts to 20.

Same-origin checks use `ADMIN_ORIGIN`; configure it to the actual storefront origin for public shopping endpoints as well as admin. Configure `HOSTINGER_SALES_CHANNEL_ID` and `HOSTINGER_STORE_URL` for the existing checkout mapping and allowed return domain. No private credentials are sent to the browser. Review/checkout responses are no-store; errors are sanitized.

Canonical cart contents, reviewed prices, and application environment bind the durable idempotency receipt. Browser session storage retains a receipt across refresh/return for the unchanged cart. Replays return the existing URL when complete; pending/uncertain receipts never trigger a second provider creation. Changed contents use a new attempt. If browser session storage is unavailable, this protection persists in memory for the current page and on the server for known request IDs.

Checkout cancellation and success return pages link back to the retained cart. A success URL does not verify payment, confirm an order, decrement stock, or clear the cart. Paid orders retain existing admin confirmation of stock/delivery. Customer checkout/payment totals and actual delivery/tax amounts remain hosted-provider responsibilities.

## Verification and release limits

Run `npm run lint`, `npm run typecheck`, `npm run test:ui`, `npm test`, `npm run build`, and `git diff --check`. Database suites require an explicitly disposable configured database and are skipped otherwise.

ISSU-10 verified local contracts with mocked provider/database dependencies, static UI fixtures, and responsive homepage/cart browser checks. Four sample products are published in the test application: Almonds, Cashews, Potatoes, and Red Onions, each with two pack sizes and illustrative prices. The prior Akhrot draft was preserved. Browser checks verified discovery, details, two independent almond variant lines, a ₹980 subtotal, refresh persistence, and homepage-to-full-catalogue navigation. Some test variants have uncertain/unlinked provider creation receipts and remain unavailable pending review; do not repeat those creations blindly.

Migration 0015 repaired stale trigger definers that blocked catalogue updates; see the [migration guide](../migrations/README.md). Live multi-line checkout, concurrent last-unit behavior, shipping quotes, and payment completion remain release checks. No live checkout session or paid order was created, and no deployment was performed.
