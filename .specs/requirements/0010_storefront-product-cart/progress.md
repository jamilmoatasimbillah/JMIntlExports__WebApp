# Progress

## 2026-12-07 — Initial planning

- Read repository/frontend rules, workflow/documentation guides, and commerce design references.
- Inspected homepage shells, catalogue layout/cards, variant selection logic, public catalogue projection, public availability/checkout handlers, and local-to-provider checkout mapping.
- Confirmed the homepage currently contains full ordering cards with variant/quantity quick checkout. Existing price-range calculation should be reused.
- Confirmed application checkout accepts one variant/quantity and the adapter sends one item. Dedicated public details and a persistent multi-line cart need implementation.
- Recorded requested behavior separately from proposed acceptance criteria. Registered ISSU-10 as Planned in the infrastructure tracker.
- No application code changed, browser visual inspection performed, or live provider operations/payment attempts performed.

## Validation

- Planning documents reviewed for consistency with inspected code and repository scope.
- `npm run lint`, `npm run typecheck`, and `npm run build` passed against the unchanged application.
- `git diff --check` passed. New planning files also checked for whitespace errors.
- These checks establish the existing application's local baseline; they do not verify the proposed shopping flow, which is not implemented.

## Deferred

- Implementation and responsive visual review follow the planning discussion.
- Provider multi-line limits and safe cart clearing require verification before checkout implementation.
- Accounts, cross-device carts, reservations, new payment/shipping/tax policies, and deployment are outside this proposal.

## Implementation started

- User authorized implementation and checkpoint commits; plan committed as `7e40987`.
- Homepage direction: India-based dry fruits and produce, warm ivory, forest green, editorial food imagery. Generating original illustrative hero assets; actual catalogue photos remain product-specific.
- Implementing persistent guest cart in a public route-group provider, shared across details/cart/navigation.

### Hero image checkpoint

- Generated and inspected two original illustrative food scenes with the built-in image tool.
- Saved optimized WebP hero and produce inset in `apps/frontend/public/images/storefront/`; prompts and usage documented in `wiki/storefront/hero-images.md`.
- Verified provider schema: `/v2/channels/{sales_channel_id}/checkout` supports up to 100 items and quantities 1–10000. Application carts deliberately cap at 20 variants.

### Commerce checkpoint

- Added bounded canonical cart contracts, public review endpoint, published/environment-constrained product lookup, duplicate quantity merging, currency checks, and current-price comparison.
- Extended existing checkout and provider adapter to submit multiple mapped variants once; retained legacy single-item compatibility, durable receipts, and uncertain-response protection. No migration required.
- New cart tests: 5 passed. Existing stock/storefront tests: 9 passed. UI regression checks: 14 passed. Typecheck passed.
- Generated imagery committed as `5cf88f9`.
