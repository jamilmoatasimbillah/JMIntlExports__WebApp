# ISSU-6 progress

## 2026-11-28 — Specification and planning

- Read repository/frontend rules, central tracker, lifecycle templates, ISSU-5 specifications, and current admin documentation.
- Inspected admin shell, list/editor components, hooks, server composition, action contracts, admin types, provider pagination, local category membership, draft queries, and existing palette/shared primitives.
- Applied the requested ecommerce-development and data-table-design skills and relevant references, including their review checklists.
- Defined standard semantic tables for products, drafts, categories, and variant comparison; focused forms handle edits. Defined columns, price/stock semantics, scoped counts, query persistence, states, responsive behavior, and acceptance criteria.
- Recorded source-specific constraints: local drafts differ from remote draft-status products; draft summaries need bounded queries and durable publication-state classification; provider-side sort/filter/variant completeness must not be assumed.
- Created the five lifecycle files and added ISSU-6 to the infrastructure tracker as Planned. Application implementation remains pending.

## Verification

- Specification review: table pattern/anatomy, stable identity, data ownership, interaction scope, unknown values, error recovery, permission behavior, accessibility targets, and responsive rules are defined in requirements.md.
- Source and documentation inspection only; no runtime screen inspection, screenshots, live integration calls, or production writes performed.
- Passed documentation consistency checks: all five lifecycle files present, local links resolve, R1–R26 are unique and sequential, and the central tracker links the new spec.
- Passed frontend `npm run lint`, `npm run typecheck`, and `npm run build` (including standalone preparation), plus `git diff --check`. These check the unchanged application baseline; no application code was modified.
- No new behavior tests were needed for this documentation-only change. Implementation interaction, visual, and assistive-technology checks remain pending.

## Deferred

- Application implementation and its runtime/visual acceptance checks.
- Production deployment and live integration verification.
- New commerce modules, bulk operations, advanced inventory, role expansion, analytics, and unsupported provider capabilities as excluded in spec.md.

## Assumptions and open verification

- Catalogue volume and device usage are not measured; pagination is the planned default.
- Validate completeness of provider list variants before claiming full price/stock/count summaries.
- Inspect creation receipt states when implementing the safe draft-summary classifier. Do not infer that missing remote ID means publication never started.
- No product-policy decision is required to produce these files; current pricing, inventory, and publication policies are preserved.

## Stock scope extension — 2026-11-28

- User requested backend persistence of available stock and an availability API, reporting that published products can currently accept orders irrespective of quantity.
- Inspected public DTOs, catalogue loading, quantity helpers, product forms, direct quick-checkout provider calls, and existing storefront tests. Client checks already bound tracked stock; untracked variants allow up to 10,000 units. There is no application-server preflight or local stock snapshot. Live configuration/root cause is unverified.
- Expanded spec and requirements with R27–R34: variant-level PostgreSQL snapshots, GET availability API, POST checkout gate, fresh provider validation, storefront feedback, admin refresh, concurrency limits, and focused verification cases.
- Preserved Hostinger as inventory authority. Physical untracked/unknown stock now blocks the application checkout by design; snapshots do not reserve/decrement inventory. This supersedes the earlier note about preserving all inventory policies.
- Updated the plan, pending task list, and tracker. This remains planning-only; no migration, API, or application changes have been implemented.
- Documentation link/requirement consistency and whitespace checks are rerun for this extension. Earlier lint/type/build results apply to the unchanged application baseline, not implemented stock functionality. Live stock, final provider enforcement, and concurrency remain unverified.

## Implementation checkpoint 1 — persisted stock and guarded checkout

- Committed the plan as `b5521a5` before application changes.
- Added migration 0004 for per-variant snapshots, shared request budgets, and durable checkout receipts. Added public no-store availability and same-origin checkout endpoints; both use one fresh server eligibility check.
- Physical zero/insufficient/unknown/untracked stock blocks ordering. Confirmed observations persist; serialized reads prevent older refreshes overwriting new ones. Provider outages fail closed.
- Storefront now uses the application API and keeps duplicate/uncertain checkout attempts under the same receipt. Admin stock saves refresh availability and distinguish remote save from local-refresh failures. Unknown edit quantities no longer default to zero.
- Passed lint, typecheck, production build, diff checks, and 28 automated tests; three opt-in database suites skipped in the default run. A focused lock-overlap test verifies the application concurrency contract, not final hosted-payment stock enforcement.
- No live stock changes, checkout creation, payment, deployment, or production migration performed. Provider atomic last-unit enforcement remains unverified.

## Implementation checkpoint 2 — admin tables and editors

- Stock checkpoint committed as `9a36dd2`. Migration 0004 applied to disposable PostgreSQL only; the existing opt-in admin database suite passed (29 tests passed in that run, two unrelated opt-in suites skipped).
- Added a shared semantic DataTable and pagination, desktop navigation rail/mobile modal navigation, independent catalogue/drafts views, URL-backed list context, bounded receipt-aware draft summaries, and searchable/sortable category tables.
- Added variant comparison and a focused validated editor, explicit unknown-stock fields, snapshot check times, dirty-form protection, scoped saves, and safe return links.
- Browser-tested disposable fixture drafts/categories: sign-in, draft pagination, detail/back context, category search, edit dialog Escape/focus restoration, and navigation. Checked responsive widths 360/768/1440 with table overflow contained; no live commerce credentials enabled in preview.
- Browser inspection exposed a receipt-only publication state that the old draft detail treated as private. Updated detail reads to recover known remote IDs from complete receipts and block fresh publication on uncertain receipts. Server publication safeguards remain intact.
- Isolated PostgreSQL stock/draft suite passed: persistence, zero/null/untracked handling, refresh failures retaining successful timestamps, lock overlap, receipt classification, literal name search, and 25-row pagination/counts.
- Full validation and final limitations will be recorded after review.
