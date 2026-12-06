# Todo

Status: Completed at user request on 2026-12-06. Deferred release actions remain outside the completed implementation.

- [x] Document specification, requirements and plan.
- [x] Implement MySQL infrastructure, connection and application SQL.
- [x] Implement MySQL schema/migration lifecycle and preserve legacy SQL.
- [x] Implement and validate data preservation/cutover tooling.
- [x] Update tests and operating documentation.
- [x] Validate regression tests, lint, types, build, Compose and whitespace.

Production deployment and remote cutover remain separate release work.

## MariaDB follow-up

- [x] Add MariaDB compatibility, clear diagnostics and strict initial-failure recovery.
- [x] Reproduce/validate MariaDB recovery and application behavior; retain MySQL coverage.
Deferred at user request: production initial-schema recovery and readiness verification. This is excluded from implementation completion; production must remain unchanged until newly authorized.
- [x] Run lint/types/tests/build/whitespace and refresh the source package.

- [x] Correct and verify cloud-connected container promise/session lifecycle warnings.

- [x] Perform explicitly authorized Kismis 100g recovery and complete [TEST] product creation; verify provider and browser readback. Inactive Kismis 200g was not retried.

## APP_ENV development

- [x] Implement runtime mode, durable classification and automatic protected prefixes.
- [x] Enforce catalogue/provider/draft/checkout/image/order boundaries and receipt scope.
- [x] Add test banner, immutable prefix controls and order classification labels.
- [x] Verify MySQL/MariaDB migrations, isolation/tampering/mixed orders and baseline behavior.
- [x] Complete lint/types/build/whitespace, documentation and source package.


## Closure

- [x] Mark ISSU-7 completed in the central tracker.
- [x] Generate issue.md and finalize spec.md and requirements.md.
- [x] Preserve separate production release actions and provider limitations.
- [x] Generate the requested PR title/description in pull-request.md and validate its document links.
