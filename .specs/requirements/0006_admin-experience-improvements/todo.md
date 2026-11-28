# ISSU-6 tasks

## Planning deliverable

- [x] Inspect current admin source and existing ISSU-5 boundaries.
- [x] Apply ecommerce-development and data-table-design guidance.
- [x] Populate spec.md and verifiable requirements.md.
- [x] Define implementation shape, affected files, and verification plan.
- [x] Create progress.md and todo.md; register ISSU-6 as Planned.
- [x] Finish documentation consistency/link checks and record available project check results.

## Application implementation — pending

- [ ] Read applicable installed Next.js guides; verify provider list completeness and publication receipt contracts.
- [ ] Build shared semantic table UI and responsive admin navigation.
- [ ] Implement catalogue/drafts views, validated URL state, independent error handling, and scoped pagination.
- [ ] Add bounded local draft summaries with receipt-aware states and matching counts.
- [ ] Convert categories to searchable, sortable, paginated rows with focused forms.
- [ ] Add variant comparison and focused editor; retain exact currency and stock safeguards.
- [ ] Reorganize detail sections, dirty-state warnings, independent saves, and picture/publication recovery feedback.
- [ ] Add a forward-only variant stock snapshot migration and freshness/concurrency-safe persistence.
- [ ] Implement a server-only availability service and GET /api/stock/availability with public visibility checks and safe failure states.
- [ ] Implement POST /api/checkout with immediate server stock validation, trusted callbacks, and origin/rate controls.
- [ ] Route storefront availability/checkout through the application API; block zero, insufficient, unknown, and untracked physical stock.
- [ ] Refresh snapshots after confirmed admin stock writes and report local-refresh failures separately.
- [ ] Verify stock/API edge cases and document provider atomic-enforcement/concurrency limits; never decrement on checkout redirects.
- [ ] Verify edge cases, keyboard/focus behavior, responsive widths/zoom, auth, conflicts, partial failures, and public regressions.
- [ ] Run lint, types, build, meaningful tests, and git diff checks; record limitations.
- [ ] Update wiki/admin documentation and lifecycle status to reflect actual delivery.

## Deferred

- [ ] Address excluded commerce modules, bulk tools, advanced inventory, or new roles only under separate requirements.
- [ ] Deploy or perform live-store verification only when separately requested.
