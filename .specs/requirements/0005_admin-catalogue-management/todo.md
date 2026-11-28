# ISSU-5 todo

- [x] Register ISSU-5 and assess Hostinger API capabilities.
- [x] Generate full specification and acceptance criteria.
- [x] Define application-owned categories and Hostinger-owned pricing/basic stock.
- [x] Specify one admin role, secure sessions, and operator provisioning/reset.
- [x] Read applicable implementation guides and recheck provider contracts/limits.
- [x] Add versioned migrations and document database operations.
- [x] Implement admin provisioning, password reset, login/logout, session expiry/revocation, throttling, and server authorization.
- [x] Implement local category CRUD, product assignments, and public catalogue filtering.
- [x] Implement product search/pagination, physical creation, editing, and archive.
- [x] Implement exact variant pricing and basic inventory management.
- [x] Handle partial saves, stale values, provider failures, and duplicate submissions.
- [x] Verify authentication/security, category, provider, currency, inventory, and partial-save behavior with isolated data.
- [x] Verify public catalogue/checkout regressions and accessible responsive screens.
- [x] Run lint, types, production build, and git diff --check.
- [x] Document setup/operations/limitations and update acceptance status.

## Deferred operational work (outside completed implementation scope)

- [ ] Review and deploy the application when requested.
- [ ] Configure reachable production PostgreSQL, apply migrations, and provision the real administrator using the documented hidden-password command.

## Migration manager follow-up

- [x] Extract and extend the transactional migration runner.
- [x] Add dedicated commands and preserve the admin migrate alias.
- [x] Verify migration history, drift, rollback-on-failure, and compatibility.
- [x] Update documentation and run lint/types/build/diff checks.

## Documentation reconciliation

- [x] Update root/wiki/project mappings and environment examples.
- [x] Validate links, setup commands, and packaged documentation.

## Separate operating guides

- [x] Split admin and migration guides and update references.
- [x] Verify source/package links and required checks.

## Pictures and publication follow-up

- [x] Add local draft/image persistence and explicit publication orchestration.
- [x] Implement signed upload/attachment provider and server validation.
- [x] Add draft editing, picture preview, primary image controls, and local draft lists.
- [x] Verify publishing/image failures and security with mocked remote writes.
- [x] Update guides, source package, lint/types/build/diff verification.

## Multiple pictures and storefront gallery

- [x] Migrate legacy draft pictures and implement per-picture draft management/publication.
- [x] Add batch selection/previews with partial-upload safety.
- [x] Build the public gallery using sales-channel image data.
- [x] Verify migration, publication, gallery, privacy, and checkout behavior.
- [x] Update guides/package and complete lint/types/build/diff checks.

## Upload request-limit diagnosis

- [x] Confirm running container lacks the configured 16 MiB Server Action limit.
- [x] Document frontend image rebuild requirement for configuration changes.
- [x] Rebuild frontend and verify its effective upload configuration.

## Startup connection diagnostics

- [x] Implement read-only startup probes with safe independent result logging.
- [x] Verify success/failure isolation and secret redaction; run required checks.
- [x] Update operating documentation/package and verify local startup logs.

## Closure

- [x] Mark ISSU-5 completed at the user's request on 2026-11-28.
- [x] Generate issue summary and pull request description.
- [x] Validate closure documentation and commit it separately from unrelated local edits.
