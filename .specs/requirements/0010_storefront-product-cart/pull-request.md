# ISSU-10: Redesign storefront discovery and add a persistent multi-variant cart

Replace the homepage's large single-item checkout cards with a product browsing flow: a four-card homepage preview, the complete `/products` catalogue, dedicated `/products/[productId]` details, and `/cart`. Customers can add several variants with independent quantities and review them as separate cart lines before one hosted checkout.

For example, adding two 250g almond packs and one 500g pack produces two cart lines and a ₹980 subtotal at the sample prices. The cart restores after refresh and retains shopping intent on recoverable failures and checkout returns.

## Changes

- Add two optimized, generated illustrative hero assets and retail/B2C, wholesale/B2B, and product-family content. Replace both numbered shopping-step strips.
- Limit the homepage to four cards and provide See all products and Explore all products links to the full catalogue. Use Products in the header and remove the requested location text from the top strip/footer.
- Preserve category filtering, pagination, and product-detail return context on the full-list route. Cards display price ranges and available variant labels; ordering controls live on details.
- Reuse the shared gallery and image fallback on product details. Use react-hook-form/Zod to select independent whole-number quantities for multiple variants.
- Add a public route-group React Context cart with versioned, environment-specific browser persistence for up to 30 days. Store only shopping intent; refresh public data and treat server prices as authoritative.
- Support up to 20 distinct variants and 10000 units per variant, merged duplicate quantities, line edits/removal, subtotals, and explicit restoration/loading/retry/uncertain-checkout feedback.
- Add `/api/cart/review` and extend `/api/checkout` for canonical multi-line inputs, while retaining single-variant compatibility. Validate environment, publication, active status, currency, quantities, prices, availability policy, and local-to-provider mappings before submitting all items once.
- Preserve same-origin checks, trusted checkout redirects, server-only credentials, rate limits, durable idempotency, and uncertain-response protection. Cart addition does not reserve stock; success navigation does not verify payment or clear the cart.
- Add forward migration 0015 to rebind eight existing integrity triggers to CURRENT_USER after a removed remote-access account blocked catalogue updates. Preserve the original trigger names, tables, events, timing, and bodies; change no accounts or grants.
- Publish four test products with two sample variants each in the supplied test application. These are database fixtures, not production seed data or a deployment step. Preserve the pre-existing Akhrot draft.

## Validation

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, including standalone packaging and new routes.
- `npm run test:ui`: 18 passed.
- `npm test`: 53 passed; 11 optional isolated-database suites skipped because no disposable database was configured.
- `git diff --check`: passed.
- Browser: responsive homepage/empty cart, four published sample cards, details, separate almond variant additions, ₹980 subtotal, refresh persistence, full-list navigation, and final copy/link changes verified.
- Migration 0015: applied through the existing manager to the supplied app's configured database; all 15 migration-history checks passed. Regression coverage compares every recreated guard with its original definition for MySQL and MariaDB SQL output. Rollback-only database probes verified unchanged environment ownership and immutable inventory history. This does not constitute a disposable MySQL/MariaDB integration run for the new migration on both engines.

The final navigation-only refinement was followed by lint/typecheck/build/diff checks; test counts above are from the preceding applicable implementation checkpoints. This closure adds documentation only.

## Rollout and limitations

1. Review migration history and apply pending migration 0015 through the existing manager on each target database using its supported owner. DDL commits implicitly. The supplied local app's configured database already has it applied; do not edit applied migration files or replay DDL manually.
2. Build/deploy the frontend separately. Verify APP_ENV, ADMIN_ORIGIN, HOSTINGER_SALES_CHANNEL_ID, and the existing HTTPS checkout return origin for the target runtime. Only exact APP_ENV=production selects production records.
3. Review held/unfinished provider creation receipts for unavailable sample variants before retrying provisioning. Some variants are mapped and orderable; others intentionally remain blocked. Do not duplicate uncertain provider creations.
4. Complete live multi-line hosted checkout, shipping/payment, concurrent stock, and merchant-confirmation acceptance in the intended payment test mode before release. No checkout session or paid order was created in this work.

Intermittent remote database timeouts were observed separately from the stale-definer repair. If a future remote-account lifecycle change removes the trigger definer again, use a reviewed forward repair; do not disable integrity guards or broaden account access.

ISSU-10 was completed at the user's request on 2026-12-07 with these boundaries. This file supplies a PR title and description; it does not create, publish, or merge a remote pull request.

Related: [issue](issue.md), [specification](spec.md), [requirements](requirements.md), [validation history](progress.md).
