# Requirements

## Requested behavior

- R1: The homepage provides professional, responsive browsing with consistent imagery, spacing, typography, and navigation.
- R2: Product summaries display a price range and available variant labels. A single eligible price displays once; missing prices have an explicit fallback. Never combine currencies into one range.
- R3: Cards navigate to product details. Variant quantities and cart additions occur on details rather than in listing cards.
- R4: Customers can choose independent whole-number quantities for multiple variants and add them as separate cart lines.

## Acceptance criteria

- P1: Use `/products/[productId]` and `/cart` for details and full cart routes. Details expose only published products in the active application environment; invalid/unpublished products return not found.
- P2: Preserve primary-image/anchor behavior and reuse the gallery. Details show description, variant labels, unit prices, availability, quantities, and addition feedback. Preserve category/page context on return to browsing.
- P3: Variant quantities default to zero (not selected); selected quantities must be positive whole numbers within existing limits. Show unavailable variants clearly and prevent their addition. Distinguish known availability from pending/failed checks.
- P4: Add selected variants in one explicit action after validation. If any selected row fails, retain all selections, identify affected rows, and require correction before adding the selected set. Checks do not reserve stock.
- P5: Support several products. Cart identity is local variant ID within the application environment. Repeated additions merge quantity for the same variant; different variants remain separate. Validate the merged quantity against limits.
- P6: Cart lines show image/name, variant label, unit price, quantity, subtotal, remove action, and details link. Show a cart subtotal and explain that applicable delivery/tax totals are determined at hosted checkout.
- P7: Persist a versioned guest cart in browser storage using separate test/production keys and no personal/payment data. Restore IDs/quantities as intent, revalidating public data. Saved prices are not authoritative. Storage failure falls back to in-memory use with understandable feedback.
- P8: Distinguish restoration from an empty cart; avoid an empty-state flash. Provide adding, added, refreshing, price-changed, unavailable-line, retry, creating-checkout, and uncertain-checkout feedback. Preserve contents and selections on recoverable failures.
- P9: Checkout accepts a bounded array of variant IDs/quantities. The server normalizes duplicate IDs and validates merged quantities, published/active status, environment, currency, checkout mapping, current price, and each variant's stock/admin-confirmation policy. Any invalid line blocks the whole checkout and identifies the affected line.
- P10: Show authoritative price changes for review before a fresh attempt. Create one hosted checkout containing all valid lines. Verify provider support and limits before implementation. Reject unsupported mixed-currency carts explicitly.
- P11: Preserve same-origin checks, trusted HTTPS redirects, server-only credentials, rate limits, and durable idempotency. Bind receipts to canonical cart contents and environment. Uncertain responses must not cause duplicate provider checkout creation; changed contents require a new attempt.
- P12: Retain the cart through cancellation, return navigation, and uncertain payment outcomes. Do not clear it or mark an order paid solely because the browser reaches a success page. Verify a safe clearing policy against existing verified-order behavior.
- P13: Avoid per-card live stock requests during browsing. Check selected variants deliberately, validate all lines at checkout, bound server/provider work, and prevent stale responses overwriting newer edits.
- P14: Support mobile and keyboard use, accessible status/error feedback, labeled quantity controls, and correct focus behavior for any cart preview/drawer. No horizontal scrolling on small screens.
- P15: Preserve existing catalogue, image, pricing, stock, and order behavior. Before implementation completion, validate focused commerce tests, responsive browser flows, lint, types, production build, and `git diff --check`.

## Decisions for the implementation stage

- Settle visual direction using real product imagery and verified business copy.
- Review the proposed multi-row selector, cart preview, guest persistence, and route shape.
- Verify provider multi-item limits, failure behavior, and safe cart-clearing policy.

Implementation authorized on 2026-12-07. Include generated illustrative hero imagery for the India-based dry fruit, potato, and onion business; retain real catalogue imagery for product cards/details. Commit each important checkpoint.

## Follow-up requirements

- F1: Remove both numbered shopping-step strips. Explain retail (B2C) and business/wholesale (B2B) purchasing without inventing minimum quantities, discounts, certifications, delivery coverage, or credit terms.
- F2: Present meaningful dry fruit, potato, and onion information and label the actual catalogue Our products.
- F3: Create and publish four test products in the local test application, with illustrative descriptions/prices and useful variants. Preserve test isolation and existing catalogue records.
- F4: Check published cards, variant detail selection, cart additions and persistence with the populated catalogue. No payment or final order placement.

- F5: Repair the stale database trigger definers blocking test catalogue writes through a forward migration. Preserve all eight environment/immutable-history trigger names, tables, timings, events, and bodies; change no accounts, privileges, or stored product/order data.

- F6: Homepage shows at most four published product cards and an Explore all products link to `/products`. `/products` lists the complete published catalogue with category filtering and pagination. Keep product details at `/products/[productId]` and preserve full-list context on return.

- F7: Top strip says Dry fruits & fresh produce without India-based; footer product text omits Based in India.

- F8: Replace the homepage featured-product count with a See all products anchor to `/products`; retain the Explore all products CTA below the preview.

- F9: Label the header navigation link to `/products` as Products.

## Completion disposition

Closed at the user’s request on 2026-12-07. Delivered behavior and actual verification are summarized in issue.md and pull-request.md. Live hosted-payment/shipping/concurrent-stock acceptance, held provider creation receipts, and deployment are accepted deferred work; closure does not claim those checks passed.
