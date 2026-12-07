# ISSU-10: Improve storefront discovery, product details and cart

Status: Completed at the user's request on 2026-12-07, with the release and provider limitations below.

## Problem and outcome

The homepage combined browsing, variant selection, quantities, and single-item checkout inside large product cards. Customers needed a clearer catalogue and a way to order several packaged variants together.

The storefront now introduces the business and its retail/B2C and wholesale/B2B offering, with two generated illustrative hero images and meaningful dry fruit, potato, and onion content. The homepage previews up to four products. Products navigation, See all products, and Explore all products lead to the complete catalogue at `/products`.

Customers open a product's details, enter independent variant quantities, and add their selections to a persistent cart. Different variants remain separate lines; repeated additions merge quantities for the same variant. The cart shows current prices, quantities, subtotals, removal, and checkout feedback. The server validates the complete cart before creating one hosted checkout.

## Delivered acceptance criteria

- [x] Replace the numbered shopping-step strips with meaningful product and retail/wholesale information.
- [x] Show up to four homepage product cards with price ranges, available variants, and links to product details.
- [x] Provide a complete catalogue with category filtering and pagination at `/products`.
- [x] Use Products for the header navigation and See all products instead of a featured-product count; remove the requested location phrases from the top strip/footer.
- [x] Add dedicated product details with gallery, description, variant prices, and independent quantities.
- [x] Support a persistent guest cart with explicit restoration/loading/error states, line edits/removal, and separate variant lines.
- [x] Validate all cart lines server-side and preserve existing stock, admin-confirmation, environment-isolation, and duplicate-checkout protections.
- [x] Publish four clearly marked sample products—Almonds, Cashews, Potatoes, and Red Onions—with two variants each, preserving the existing Akhrot draft.
- [x] Repair the stale database trigger definers that blocked catalogue writes, preserving all eight guard definitions and changing no accounts or privileges.

## Verification

Lint, TypeScript, production build, and whitespace checks passed. The full automated suite passed 53 tests, with 11 optional isolated-database suites skipped; all 18 UI tests passed. The final navigation-label change was followed by successful lint, typecheck, build, and diff checks.

Browser verification covered responsive homepage/empty-cart layouts, all four published product cards, product details, adding two different almond variants as separate cart lines, the ₹980 subtotal for 2×250g and 1×500g, persistence after refresh, full-catalogue navigation, and the requested copy refinements.

Migration 0015 was applied through the migration manager to the database configured by the supplied local application. History checks passed for all 15 migrations. Rollback-only probes confirmed environment ownership and inventory-history immutability remained enforced.

## Accepted limitations and deferred work

- Some sample variants have held or unfinished checkout-provider creation receipts and remain unavailable pending review. Their uncertain creations were not repeated.
- Live multi-line hosted checkout, payment completion, shipping quotes, concurrent last-unit behavior, and merchant order confirmation remain release acceptance work. No checkout session, paid order, cancellation, or refund was performed during browser verification.
- Intermittent remote database connection timeouts were observed separately from the repaired trigger-definer error.
- Public deployment and post-deployment acceptance are separate. Other databases must receive migration 0015 through the migration manager before relying on this repair.
- Customer accounts, cross-device carts, negotiated B2B pricing, credit terms, new shipping/tax rules, and stock reservations are outside this issue.

## Requirement documents

- [Specification](spec.md)
- [Requirements](requirements.md)
- [Implementation plan](plan.md)
- [Progress and validation](progress.md)
- [Completed tasks and deferred work](todo.md)
- [PR description](pull-request.md)
