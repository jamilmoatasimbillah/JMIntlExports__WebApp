# Plan

## 1. Settle the experience

Discuss homepage → details → variant quantities → cart → hosted checkout. Inspect the rendered storefront and prepare a responsive visual direction using actual product imagery. No visual audit has been performed in this planning turn.

## 2. Homepage and browsing

- Refine `src/features/catalog/components/StoreLayout.tsx` and `Catalog.tsx`: compact navigation, useful hero, category entry points, responsive grid, verified footer content.
- Refactor `ProductCard.tsx` into a browsing summary with primary image, name, price/range, variant summary, and details link. Move ordering controls out of cards; reuse `shared/utils/catalogue-price.ts`.
- Preserve existing category/pagination URLs. Search, extra sorting, CMS controls, and promotional sections are outside this initial proposal.

## 3. Product details

- Add thin `/products/[productId]` route/view shells and a product-details feature with co-located `useLogic.ts`.
- Add a public detail projection in `shared/database/catalogue-storefront.ts`, constrained by published status and application environment. Reuse product anchors/images and gallery behavior without exposing admin data.
- Use react-hook-form/Zod for independent variant quantities. Reuse/extract selection and stock behavior from `features/catalog/useLogic.ts` through shared modules; avoid feature-to-feature imports.
- Render price/quantity/status rows, stacked on mobile, with selected-set validation and clear cart confirmation.

## 4. Cart and restoration

- Add a cart feature with React Context/useState. Place its provider where state persists across public navigation; read installed Next.js guides before framework changes.
- Store versioned environment-specific variant IDs/quantities in browser storage. Separate restoration from empty state; recover safely from stale/corrupt data and storage failure.
- Add an accessible cart count/preview and `/cart` page with edits, removals, subtotals, line errors, and retry.
- Resolve authoritative display/validation data through a BaseApi-derived provider and existing application server routes. Bound line counts, quantities, request sizes, and provider concurrency.

## 5. Multi-line checkout

- Extend `shared/api/checkout.api.ts`, `shared/types/stock.ts`, `shared/services/public-commerce.ts`, `shared/services/catalogue-availability.ts`, and `shared/api/storefront.api.ts` as needed.
- Current checkout accepts `{ variantId, quantity }`; the adapter wraps it in a one-element `items` array. Verify multi-item support/limits rather than assuming full compatibility from the array shape.
- Normalize cart lines, validate all lines, map local IDs to provider variants, review changed prices, and create one hosted checkout.
- Preserve stock/admin-confirmation policies and environment separation. Cart addition/session creation must not decrement stock.
- Keep durable receipts and uncertain-response protection. Review existing single-item compatibility and receipt storage before deciding whether any migration is needed.
- Preserve the cart on cancel/uncertain return; determine clearing against verified-order semantics.

## Validation before implementation completion

- Focused tests: range/single/missing prices; published detail lookup; variant identity and merged limits; multi-variant additions; storage restoration/corruption/failure; environment separation; changed prices; deleted/inactive/unknown lines; mixed currency; provider mapping; whole-cart rejection; retries and uncertain responses.
- Browser checks: desktop/mobile discovery and details, keyboard/focus, restored cart, delayed/failing requests, repeated additions, quantity edits, checkout cancellation and retained contents. No paid orders without explicit authorization.
- Run lint, typecheck, production build, and `git diff --check`; update storefront wiki and lifecycle records with actual results.

## Current delivery

Implementation includes homepage/hero assets, details, shared persistent guest cart, public review and multi-line checkout, and focused regression tests. The follow-up required migration 0015 to restore existing integrity-trigger definers. No provider settings, infrastructure service changes, or deployment. See progress.md for checks and release limits.

## Content and published-test-product checkpoint

1. Replace HomeHero’s step strip with concise retail/wholesale content; replace Catalog’s bottom steps with product-family information.
2. Use the supplied local admin to add/publish four test products. Diagnose the observed post-login admin error as needed, without changing authentication policy.
3. Validate the populated storefront/details/cart, run lint/types/build/diff checks, update tracking, and commit checkpoints.

### Required database prerequisite

The shared database’s eight existing guards retain a removed remote-login host in their DEFINER. Add migration 0015 to recreate the same guards under CURRENT_USER, preserving their original bodies. Check existing migration history and trigger definitions before application, use the existing migration runner, then verify all definitions and test isolation/immutable-history behavior in rollback-only probes. This repairs the observed ER_MALFORMED_DEFINER without creating accounts or granting privileges. Remote access-account lifecycle changes can require repeating a reviewed definer repair in future.

### Homepage preview and full-list routing

Add `/products` page/view shells using existing loadCatalog. Use Catalog in preview mode for the homepage (first four products, no filters/pagination, full-list CTA) and list mode for `/products` (no homepage hero/product-family content, full filters/pagination). Update category, header, detail-return, cart shopping, and empty-state links to the complete list.

### Navigation label refinement

Rename the existing header catalogue link from Our collection to Products, retaining `/products`. Run required repository checks and commit the checkpoint.

## Closure

Completed at user request on 2026-12-07. Generated issue.md and pull-request.md from the established prior-issue structure because the central template directory contains only the five core lifecycle templates. Updated the central tracker and recorded remaining provider/release work as accepted deferrals. No further implementation is planned under the closed issue.
