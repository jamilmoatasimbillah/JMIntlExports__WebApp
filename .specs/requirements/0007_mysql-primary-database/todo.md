# Todo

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
- [ ] Deferred at user request: production initial-schema recovery and readiness verification. Production must remain unchanged until newly authorized.
- [x] Run lint/types/tests/build/whitespace and refresh the source package.

- [x] Correct and verify cloud-connected container promise/session lifecycle warnings.

- [x] Perform explicitly authorized Kismis 100g recovery and complete [TEST] product creation; verify provider and browser readback. Inactive Kismis 200g was not retried.
