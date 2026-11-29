# ISSU-6 implementation plan

## Delivery stages

The plan was committed before implementation. Stock and admin table checkpoints are committed; the subsequent product form/image refinement and final verification are recorded in progress.md.

1. Confirm source contracts and installed Next.js guidance. Check provider pagination and whether list variants are complete; verify remote operation schemas before changing provider behavior. Define safe list DTOs for local draft and publication-receipt summaries. Do not assume new remote sort/filter capabilities.
2. Establish the shared semantic table anatomy and responsive admin shell. Reuse current Input/Button primitives and palette. Keep domain renderers and mutations outside the table primitive.
3. Implement catalogue and drafts views with URL state, independent loading/failure handling, scoped pagination, and source-specific summaries. Add bounded draft queries and receipt-aware publication states. Preserve provider default ordering and explicit Search submission.
4. Convert categories to the same table system with complete-collection search/sort/page behavior and focused create/edit/delete flows.
5. Reorganize product and draft editors. Add a read-only variant comparison table and one focused variant form, scoped save feedback, safe unknown-stock handling, dirty-state protection, and preserved list context.
6. Add the stock snapshot migration and server-only availability service. Implement the availability endpoint and server-mediated checkout with public-visibility checks, fresh provider reads, safe snapshot persistence, and no-store responses. Route the storefront through the application provider; refresh snapshots after confirmed admin stock updates.
7. Verify representative behavior and regressions, including zero/unknown/untracked physical stock, unavailable services, and stock changing before checkout. Establish the limits of provider concurrency enforcement, document delivered behavior, and update lifecycle files. Mark ISSU-6 complete only after implementation and its checks are actually done.
8. User follow-up: refine product detail/create/draft arrangement under R35. Use a consistent main form column and supporting side column, ordered sections, compact identity/status header, and section-level save/cancel footers. Reuse the existing forms and actions; keep publish and category writes separate.

## Planned file map

Paths below are relative to `apps/frontend/`; proposed new names may be refined during implementation without changing the requirement.

| Area | Existing/proposed files | Responsibility |
| --- | --- | --- |
| Shell | `src/features/admin/components/AdminShell.tsx` | Navigation rail, mobile navigation, account controls, content width |
| Shared table UI | New `src/shared/ui/organisms/DataTable.tsx`; small molecules only if reused | Semantic table structure and consistent states/footer; no domain fetching, auth, or mutations |
| Catalogue/drafts | `src/features/admin/components/Products.tsx`; new `ProductsTable.tsx`, `DraftsTable.tsx` | Source-separated view, toolbar, row renderers, counts and navigation |
| Categories | `src/features/admin/components/Categories.tsx` | Table, search/sort/page controls, focused form and confirmation |
| Editors | `src/features/admin/components/ProductEditor.tsx`, `DraftEditor.tsx`; new `VariantsTable.tsx`, `VariantEditor.tsx` | Section layout, comparison, focused validated edits and recovery |
| State | `src/features/admin/useLogic.ts`, `draft-useLogic.ts`; focused new table/editor hooks as needed | Validated URL state, query lifecycle, stale-result protection, dirty/pending/error state |
| Server composition | `src/features/admin/views.tsx`, `actions.ts` | Authorized independent source reads and safe DTOs; preserve action contracts |
| Local data | `src/shared/database/drafts.ts` | Bounded summary query/count and receipt-aware publication state; retain existing detail/publish methods |
| Types/utilities | `src/shared/types/admin.ts`; new `src/shared/utils/admin-table.ts` | Typed list/query contracts and pure summary/state formatting |
| Provider | `src/shared/api/admin-catalogue.api.ts` only if needed | Confirm completeness metadata; retain server-only BaseApi and existing supported remote behavior |
| Routes | Existing `src/app/admin/` shells and `view.tsx` files only as needed | Carry validated query/return state; preserve URLs and auth boundaries |
| Verification/docs | `tests/admin*.test.ts`, focused new table tests; `wiki/admin/README.md` | Meaningful behavior tests and durable usage documentation |
| Stock persistence | New `migrations/0004_variant_stock_snapshots.sql` (use next available number at implementation), `src/shared/database/stock.ts` | Validated snapshots, freshness/error metadata, concurrency-safe observation updates |
| Availability domain | New `src/shared/services/stock-availability.ts`, `src/shared/types/stock.ts` | One server-only eligibility decision for public reads and checkout; safe public versus authorized admin output |
| Public API | New `src/app/api/stock/availability/route.ts`, `src/app/api/checkout/route.ts` | Thin validated request adapters, origin/rate controls, status/error contracts |
| Storefront integration | New `src/shared/api/checkout.api.ts`; existing `storefront.api.ts`, `features/catalog/useLogic.ts`, `components/ProductCard.tsx` | Application BaseApi client; server-mediated checkout; async availability UX |
| Stock verification/docs | New `tests/stock.test.ts`, `tests/checkout.test.ts`; `wiki/storefront/README.md`, `wiki/migrations/README.md` | Snapshot/API/preflight/concurrency coverage and operational limitations |

No public visual redesign, package/dependency change, or global stylesheet change is currently planned. Public ordering behavior intentionally changes to enforce stock. A new numbered migration is required for stock snapshots; keep applied scripts unchanged.

## State and data flow

- Validated URL query → feature hook → authorized server action → existing provider or bounded PostgreSQL summary query → typed result → domain renderer → shared table.
- Catalogue and drafts have independent results, query state, pagination, errors, and totals. Fetch the active view; a failed dependency must not make the other view inaccessible.
- Local draft summary joins durable creation receipts and per-image state without exposing image bytes or private provider payloads. Define one shared state classifier for filter/count/render consistency, including uncertain creation without a remote ID.
- Preserve raw money/quantity values until domain formatting. Use safe exact currency utilities. For list responses with incomplete variants, show explicitly partial summaries instead of fetching every product detail to fill the table.
- Editor changes flow through existing actions and server validation/revision checks. A shared table never performs writes. Preserve metadata/category/image/variant save boundaries and per-picture recovery.
- No new live-store operation is necessary for the planning deliverable. Any future provider-contract verification must be read-only.
- Public availability/checkout → server-only shared availability service → current provider visibility/variant data → serialized validated snapshot persistence → eligibility result. Checkout performs this immediately before calling the hosted checkout provider; a previous GET or stored snapshot is insufficient authorization.
- After an admin stock write succeeds, refresh the snapshot from confirmed provider values. Report remote-write and local-persistence outcomes separately; do not repeat successful stock writes to repair a snapshot.
- Start with request-driven refresh, not an assumed scheduled sync or unverified webhook. Document that stored data may become stale when the external store changes; no decrement, reservation, or payment confirmation is inferred locally.

## Verification plan

| Concern | Representative cases |
| --- | --- |
| Summaries | Multiple currencies, zero sale price, absent variants/prices, partial variants, untracked stock, null/negative/zero stock; no false zero or complete totals |
| Publication | Private draft, uncertain creation receipt without remote ID, remote ID with ready/uncertain/attached images, completed publication omitted from follow-up; never duplicate creation |
| Query state | Invalid page/view/status, search reset, Back/detail return, same-origin return validation, page clamp after deletion, full-dataset category sorting, stable draft pagination and counts |
| Async states | Slow older response ignored; initial load versus refresh; source-specific errors; filtered empty versus empty; retry retains query |
| Mutations | Field validation, unknown-stock edit, dirty Cancel/reload/navigation, partial category failure, lost upload response, duplicate click, stale revision, session expiry and denied action |
| Accessibility/layout | Native headers, sort announcements, keyboard forms/menus, focus return, 360/768/1440px, 200% zoom, long names/SKUs, many variants/currencies |
| Regression | Existing admin/auth/draft/gallery/integration tests plus public catalogue and hosted-checkout behavior with isolated fixtures |
| Stock/API | R27–R34: snapshot uniqueness/freshness, no old-response overwrite, zero/null/untracked physical stock, trusted visibility, insufficient stock, provider/database outage, rejected preflight never creates checkout, redirect never decrements stock |

The current source already blocks known tracked zero stock in the client. Inspect actual tracking flags and responses to diagnose the reported production behavior; do not claim that inspection has occurred. Read installed Next.js route-handler/server guidance before adding endpoints, and verify provider inventory enforcement using authoritative contracts. No assumption of atomic reservation is permitted.

Run frontend lint, typecheck, production build, relevant tests, and repository `git diff --check` before implementation completion. Automated checks alone do not prove visual quality or live provider behavior.

## Image refinement files

`AdminEditorLayout.tsx` supplies the consistent header/section hierarchy. `ImageSelection.tsx` separates the local queue from `SavedImageGallery.tsx`; `ProductPictureForm.tsx` owns explicit upload intent via the existing image hook. Existing/new product and draft editors compose these pieces while retaining their own domain saves. `tests/admin-image-ui.test.tsx` runs separately without React server conditions using `npm run test:ui`.

## Independent catalogue revision — 2026-11-29

1. Add migration 0005 for catalogue products/variants/images, ledger movements, remote mappings/provisioning receipts, and minimal order-line reconciliation baselines.
2. Implement local CRUD, image access, revision-checked SKU adjustments and a server-only catalogue/inventory service. Preserve legacy draft/remote routes without making remote products the primary catalogue.
3. Add provider order reads using authoritative SDK schemas. Add explicit link/adopt/create-and-sync operations with durable receipts, fresh baselines, drift detection and safe review states. Retain explicit limitations where the provider cannot guarantee atomic external quantity updates.
4. Switch primary admin product list/create/detail to local catalogue and add SKU, mapping, adjustment, ledger and sync controls using shared tables/forms. Store images independently with protected draft/public published serving.
5. Switch public loading to local products, add range display/mandatory option choice, and resolve local SKU IDs to trusted remote IDs in availability/checkout.
6. Verify using isolated PostgreSQL plus provider fixtures, document migration/adoption/reconciliation policy, update tracking, and commit checkpoints.

Assumptions: packaged SKUs have independent units; no shared bulk stock conversion. Existing records are adopted explicitly. No live provider writes, deployment, or production migrations are authorized by implementation testing.

Independent catalogue delivery is implemented and committed at `6ba2e19`, followed by concurrency/UI recovery and stable ledger-order verification updates. Migrations 0005 and 0006 must be applied before release; existing records are adopted explicitly. Source checks and isolated/browser evidence are recorded in progress.md. No production migration, live provider mutation, or deployment was performed.

## Hostinger product-only linking correction

Remove the operator-entered external variant field. Change the link action/service to accept only a Hostinger product ID, read its single internal checkout record on the server, and retain that reference privately for inventory/order/checkout calls. Update SKU controls, external listing labels, operating guidance and mapping tests; no database migration is needed.

User clarified the desired association: Hostinger catalogue ID → PostgreSQL products; Hostinger physical product ID → PostgreSQL variants. Add migration 0007 for the product's store-scoped catalogue reference and rename external mapping columns to `hostinger_product_id` / internal `checkout_reference_id`. Keep UUID primary keys and all existing associations unchanged. Expose only catalogue/product business references in the forms; do not invent an external catalogue endpoint or claim remote verification of an opaque catalogue reference.


## Automatic provisioning revision

1. Record R47–R51 and provider evidence; commit the revised plan before implementation.
2. Add forward-only migration for automation state, store-bound receipts and per-image copy receipts; preserve legacy catalogue reference data.
3. Add bounded local-first orchestration, generated names, creation replay safeguards and automatic image copies using existing BaseApi uploads.
4. Wire authorized save actions, remove normal ID/link forms, expose saved/pending/review and continuation states using existing UI.
5. Exercise fixture-only PostgreSQL/provider integration, UI contracts and required checks; update operating guide and commit implementation.
6. Leave category creation/rename explicitly blocked pending a supported provider operation. No live provider writes or deployment are included.


Supported-operation result: migration 0008, automatic physical-product provisioning/update, local-first save orchestration, per-image copy receipts, bounded continuation and explicit UI recovery states are delivered and verified. Category CRUD remains blocked. See progress.md for exact checks and remaining provider/browser boundaries.


## Confirmed creation status correction

1. Read the reported product and its store-bound creation receipt; reproduce setup failure without new creation.
2. Project creation receipts into admin DTOs and expose accurate created/incomplete/uncertain states; target variant continuation.
3. Normalize optional sale prices at the API boundary and initialize tracking independently of pricing.
4. Add regression coverage for a confirmed creation followed by rejected setup, safe resumption and status rendering. Run required checks and commit.
5. Request explicit approval before any further live diagnostic/setup mutation rejected by automatic approval review. Keep local/isolated work moving independently.


## Payment-first ordering revision

1. Commit R54–R59 and the explicit payment-first decision before implementation.
2. Add forward-only policy/tracking-mode/confirmation schema, preserving historical applied movements.
3. Separate checkout eligibility from stock, update truthful storefront/return copy, and sync physical items without provider stock enforcement.
4. Add captured-order review/confirmation/rejection services and authenticated compact admin queue; confirmation allocates stock exactly once.
5. Verify isolated checkout/order/inventory edge cases and required checks; update operating guidance and commit.
6. Apply the new migration to the local app and synchronize existing mapped items under the requested policy; inspect provider/read-only eligibility without creating payments. Live changes remain subject to tool approval review.


Payment-first result: migration 0009, fresh stock-independent eligibility, customer notice, transactional admin decisions and the Orders queue are delivered. Local migration and provider activation were verified on the existing published Kaju variants. No real customer checkout/payment or order decision was created during validation. See progress.md for fixture, browser and live-readback evidence.


## Disabled-action corrections

1. Inspect the current storefront and reported order without checkout/payment/order-decision mutations.
2. Define precise storefront action states and disabled admin decision reasons.
3. Add forward-only minimal payment-total/readiness fields and a shared settlement predicate; thread it through provider parsing, reconciliation and fresh decisions.
4. Test readiness states, not-required paid/unpaid/missing totals, refund/changed-order holds and UI states; run required checks.
5. Apply the local schema/read-only reconciliation, verify actual buttons without creating payment or confirming an order, update docs and commit.


Disabled-action result: checkout labels now reflect selection/quantity/checking/readiness; authenticated paid totals resolve the reported `not_required` order's false hold; disabled admin decisions explain their prerequisites. Migration 0010 is applied locally, the reported Confirm/Reject actions are enabled, and the order remains pending with no allocation. Validation and operating-guide updates are recorded in progress.md.


## Order detail and refund follow-up implementation

1. Record R62–R66 and commit the plan before implementation; inspect provider detail contracts and local decision/reconciliation paths.
2. Add forward-only order snapshots, immutable timeline, refund follow-up and request receipts, with honest legacy backfill.
3. Capture deduplicated provider observations and transactional local decision/allocation/refund events; add scoped detail reads and validated refund transitions.
4. Add thin detail route, editor page, items/totals/customer sections, paginated timeline and focused refund form; link order IDs from listing.
5. Test migrations, privacy, stale/replay/concurrent updates, transitions, observations and recovery; run required checks and commit checkpoints.
6. Apply local migration and verify the existing order details in the browser read-only. No live refund/order decision or provider write is part of verification.


Delivered: migration 0011, scoped order details, durable provenance-aware timeline and audited external-refund progress tracking. Local schema and real detail-page readback were verified without a real refund/order decision. Integration, upgrade, UI and project validation evidence is recorded in progress.md. Actual refund execution remains external.


## Order detail presentation refinement — next implementation

1. Use the captured current-page review and order-details-design.md as the implementation contract; R67–R71 are planning only.
2. Extract a pure refund presentation helper and define fixtures/edge cases before changing layout. Preserve existing workflow authority.
3. Recompose the header, attention panel, main items/payment/history content and customer sidebar with existing tokens/components.
4. Replace the always-open refund form with a conditional summary and accessible focused editor; preserve dirty/replay/stale protections.
5. Verify visibility/transition states, responsive/keyboard/zoom behavior, lint/types/tests/build and whitespace; update wiki/progress and commit the implementation separately.


Presentation refinement delivered: pure refund-presentation policy, compact status/header/attention layout, conditional active/terminal summaries, focused native dialog, relevant fields and fresh-provider reload recovery. No backend/provider/schema changes. Verification and remaining zoom/assistive-technology limits are recorded in progress.md.


## Closure — 2026-11-29

Completed at the user's request after implementation checkpoint `9b0efa1`. Added the requested issue.md and pull-request.md supplementary handoff files and marked the central tracker completed. Remaining provider-blocked, verification and release work is explicitly deferred, not represented as delivered functionality. No additional application implementation is pending in this closed issue.
