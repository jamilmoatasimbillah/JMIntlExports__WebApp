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
- New cart tests: 5 passed. Existing stock/storefront tests: 9 passed. UI regression checks: 14 passed. Initial typecheck passed before the new tests; strict typing found four missing mock parameter annotations in the new tests, corrected for the next checkpoint.
- Generated imagery committed as `5cf88f9`.

### Storefront checkpoint

- Implemented product grid, generated-image hero, product details, shared gallery/image fallback, multi-variant selection, guest cart, independent line edits/removal, and hosted-checkout navigation.
- Added public route-group cart state with environment-specific 30-day browser persistence and explicit restoring/loading/empty/failure feedback. Cart remains on checkout return; return pages link back to it.
- Added fixture-rendered details/restoration/hero checks: all 17 UI tests passed. Full test suite: 52 passed, 11 disposable-database suites skipped.
- Local browser: inspected homepage and empty cart at 1440px and 390px; document width matched viewport at both sizes. Test catalogue has no published products; populated details/cart and live multi-item checkout remain release checks.
- Strict mock typing corrected. Lint passed without warnings after moving submit execution into its event handler. Production build passed. Final validation follows documentation/formatting cleanup.

### Final local verification

- `npm run lint`: passed, no warnings.
- `npm run typecheck`: passed.
- `npm run test:ui`: 17 passed.
- `npm test`: 52 passed, 11 isolated-database suites skipped because no disposable database was configured.
- `npm run build`: passed, including standalone packaging and new detail/cart/review routes.
- `git diff --check`: passed.
- Browser acceptance remains limited to the available empty test catalogue; populated-cart/live provider payment checks are recorded as release work. No deployment or provider settings changed.

### Final image sizing checkpoint

- Preserved the generated produce inset’s 3:2 aspect ratio using 96×64 intrinsic dimensions and automatic CSS width, addressing the Next.js preview warning.
- Revalidated lint, typecheck, all 17 UI tests, production build/standalone packaging, and diff whitespace checks after the adjustment; all passed.
- Storefront checkpoint committed as `3a06968`; commerce checkpoint as `6c64f91`.

## Homepage content and test catalogue follow-up

- User requested removal of both numbered shopping-step blocks, explicit B2B/B2C information, and four published local test products.
- Local admin sign-in succeeded, but the products route rendered its admin error boundary; investigating the underlying runtime error before creating records.

### B2B/B2C content checkpoint

- Replaced both numbered shopping-step sections with retail/household and wholesale/trade information plus dry fruit, potato, and onion product-family descriptions. Renamed the listing Our products.
- Lint, types, production build, and diff checks passed.
- Local admin recovered on reload but intermittent remote MySQL connection failures interrupted saves. Read-only probes subsequently connected successfully five times.
- Using the existing catalogue model and resumable synchronization services in an APP_ENV-test-only seed operation to finish the four requested sample products; fixed IDs and confirmed existing fixture ownership prevent duplicate writes. No connection/authentication policy changed.

### Database prerequisite repair

- Confirmed all eight guards referenced a removed remote-access host account; the current account uses a different allowed host. This caused ER_MALFORMED_DEFINER on product/variant updates.
- Added and applied migration 0015 through the existing manager after verifying 0001–0014 were applied and unchanged. Migration check passes for all 15 files. No accounts, privileges, or stored records were changed by the repair.
- A regression test verifies both MySQL/MariaDB migration output preserves all original trigger bodies. It passed; existing focused migration/database unit tests also passed (9 passed, 3 isolated suites skipped).

### Published fixtures and browser acceptance

- Created/published [TEST] Almonds, [TEST] Cashews, [TEST] Potatoes, and [TEST] Red Onions with two illustrative pack sizes/prices each. Preserved the pre-existing [TEST] Akhrot draft.
- Almond variants and the 5kg onion variant are mapped/synchronized. Other variants have held/unfinished provider creation receipts; no uncertain provider creation was repeated.
- Browser verified all four published cards, almond details, adding 2×250g and 1×500g as separate lines, ₹980 subtotal, and persistence after reload. No checkout session or payment was initiated.
- User requested a four-card homepage preview with Explore all products linking to a full listing; implementing that within ISSU-10.

- Verified all eight trigger definers match the supported current account after repair. Rollback-only probes confirmed environment ownership remains immutable and inventory ledger updates/deletions are still rejected.
- Post-repair validation: lint/types/build passed; full tests 53 passed and 11 isolated-database suites skipped.

### Homepage preview checkpoint

- Homepage now displays up to four cards in a four-column desktop/two-column tablet grid, with Explore all products linking to the complete `/products` route. Filters, pagination, and return context target that route.
- Removed India-based from the top strip and Based in India from the footer as requested. Kept the unrelated hero location copy.
- Browser verified the four sample cards, the Explore all products navigation, complete-list content, and updated strip/footer.
- Fixture tests verify the four-card cap against a 12-product input and preserve full-list filtering/pagination links. All 18 UI tests passed; types and production build passed. Final checks repeated after heading/formatting cleanup.
- Provider review holds remain on some test variants; no unconfirmed creation was replayed and no payment was made. Intermittent remote connection timeouts were observed separately from the repaired definer error.

- Replaced the preview’s featured-product count with the requested See all products link, while retaining the bottom Explore all products CTA.

### Final follow-up verification

- Browser confirmed See all products replaces the preview count and points to `/products`; both full-catalogue links are present, and the top strip/footer omit the requested location phrases.
- Final lint/typecheck/production build passed; 18 UI tests passed. Full automated suite after database repair: 53 passed, 11 isolated-database suites skipped. Diff whitespace checks passed.
- Content checkpoint: `bf2b724`; database repair checkpoint: `0ef910f`. All four fixture products remain published; checkout-provider review holds are explicitly deferred, without replaying uncertain creations.

### Products navigation label

- Renamed the existing header link to Products as requested; its destination remains `/products`. Lint, typecheck, production build, and `git diff --check` passed.

## Completion — 2026-12-07

- User explicitly requested completion and issue/PR description files. Marked ISSU-10 Completed in the infrastructure tracker.
- Created issue.md and pull-request.md with the final storefront/catalogue/cart scope, generated imagery, published test fixtures, migration 0015, recorded validation, and release/provider limitations. The supplementary templates were absent; used the established prior-issue document structure.
- Recorded held provider receipts, live checkout/payment/shipping/concurrent-stock acceptance, intermittent database timeouts, and deployment as accepted limitations/deferred work. No remote issue/PR was created or closed.
- Documentation-only closure; application validation remains the successful checks recorded above. Closure status, local Markdown links, whitespace checks for all lifecycle files, and `git diff --check` passed.
