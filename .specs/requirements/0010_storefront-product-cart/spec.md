# ISSU-10: Storefront discovery, product details and cart

Status: Completed at user request on 2026-12-07. Provider receipt review, live checkout acceptance, and deployment remain deferred as documented in [issue.md](issue.md).

## Outcome

Give JM International Exports a professional storefront and a clear shopping journey: browse products and price ranges, open product details, choose quantities for individual variants, review a cart, and proceed to one hosted checkout.

The user approved implementation on 2026-12-07 and requested a plan commit, generated homepage hero imagery, and commits at important checkpoints. JM International Exports operates mainly from India and deals in dry fruits, potatoes, onions, and related produce.

## Requested scope

- Improve homepage presentation.
- Show product price ranges and available variants while browsing.
- Require the product details page for adding products to the cart.
- Represent each chosen variant as its own cart line item.
- Improve the cart loading process and feedback/recovery states.

## Delivered direction

- Compact branded navigation, a concise product-led hero, category entry points, a responsive product grid, and verified contact/policy information in the footer.
- Browsing cards show the primary image, name, same-currency price range, variant summary, and View details action.
- Details show the full gallery, description, variant rows with prices and independent quantities, and Add selected variants to cart.
- A persistent guest cart supports several products/variants, addition feedback, and a full cart page for review and checkout.

## Constraints and compatibility

- Keep the existing Next.js app, MySQL catalogue, React state/Context, BaseApi providers, product anchors/images, category filters, and test/production isolation.
- Extend the existing Hostinger checkout integration only as necessary for the cart. No separate backend or replacement payment integration.
- Preserve stock-required and admin-confirmation policies. Adding to a cart does not reserve stock or confirm an order.
- Keep price and availability authoritative on the server, validating every line before checkout.
- Preserve receipt/idempotency protections and payment/order-confirmation semantics.
- Implementation uses the approved planning direction, with India-based dry fruit and produce copy and two generated illustrative hero images. Responsive homepage/empty-cart browser checks and fixture-based details/cart tests are complete; live multi-item checkout remains a release acceptance check.

## Deferred

Customer accounts, cross-device carts, wishlists, coupons, new shipping/tax policies, stock reservations, payment-provider changes, and deployment.

## Homepage content and test catalogue follow-up

Replace both numbered shopping-step sections with meaningful product and B2B/B2C information. The business welcomes retail and wholesale buyers. Add and publish four clearly identified test products on the user-provided local application to validate populated discovery/details/cart flows. Do not place a paid order.

## Featured homepage and complete catalogue

Show up to four product cards on the homepage and an Explore all products button to a dedicated complete catalogue. Keep existing filtering and pagination on the complete list.
