# Plan

1. Record scope and inspect all database usage and installed guides.
2. Implement MySQL pool/query contracts, native SQL and explicit session/transaction locking cleanup; update configuration and Compose.
3. Archive PostgreSQL migrations without rewriting them. Create equivalent MySQL migrations and a failure-aware checksum manager.
4. Add source-preserving transfer tooling and operational runbook. Exercise fresh schema and representative preserved data against isolated databases.
5. Adapt regression fixtures to MySQL, run required checks, update tracking and report local/production cutover boundaries.

MySQL uses InnoDB, utf8mb4 with case-sensitive comparisons, explicit foreign keys, generated nullable uniqueness for primary images, and immutable UPDATE/DELETE triggers. Keep exact bigint strings. Named locks are connection scoped and must be released before a pooled connection returns. Migration failure records survive implicit DDL commits.

## Final implementation

The local cutover is delivered. Added forward-only migration 0012 for Unicode character-count constraints after validating 0001–0011. Retained applied MySQL SQL unchanged thereafter. Local schema application uses a private DBA configuration for trigger creation; the global trigger-trust setting stays disabled and the frontend uses its regular account. The standalone transfer command checks target migration names/checksums before copying.

Preserved PostgreSQL server/data, a custom-format dump and prior private frontend configuration for recovery. No remote deployment, provider mutation, payment or order decision was performed.

## MariaDB production correction

Production reports MariaDB 11.8.9. Read-only probes confirm REGEXP_LIKE is absent, the selected collation exists, and 0001 created only three empty tables before failure. Add engine detection and narrowly scoped migration SQL adaptation, read-only diagnose CLI, sanitized failure details and an explicitly invoked strict initial-migration recovery. Reproduce the exact failure on disposable MariaDB, validate complete migrations and application regression suites, then recover the verified production schema without dropping tables or importing local data. Preserve the user's package version edit.

## Container connection lifecycle correction

Read bounded logs, distinguish successful startup from later promise/idle errors, and reproduce on read-only requests. Keep UTC session initialization on a confirmed promise connection and prevent use before initialization succeeds; destroy failed sessions. Preserve named-lock cleanup and report safe error codes. Validate targeted lifecycle tests, lint/types/build and container read-only requests; do not change cloud records or provider configuration.

## Product creation correction and live verification

User-authorized controlled writes confirmed provider HTTP 400 for explicit empty descriptions and success when omitted. Normalize blank optional descriptions out of create/update payloads, preserve nonempty replacement and remote text on empty updates, expose only safe network/HTTP diagnostics, and retain creation receipts throughout recovery. Recover only Kismis100g under the explicit approval; create and verify a labeled draft test fixture through all supported product flows. Retain inactive Kismis200 and remote category automation as deferred.

## Environment implementation

1. Add pure naming/scope/order-classification utilities and one server-only runtime resolver. Add persistent is_test on products/variants/drafts/categories/checkout receipts and app_environment on snapshots. Creation/image receipt scope inherits immutable product or draft ownership. Backfill only recognized [TEST] products; preserve other legacy rows as production. Use immutable classification triggers, protected prefixes and matching parent/variant FK.
2. Enforce environment at database entry points, synchronization/mapping and provider mutation boundaries. Scope list/detail/image/checkout/legacy paths; reject forged cross-environment IDs and replay.
3. Classify provider orders from full mapped line identities, retain test/mixed labels, and block mixed/cross-scope inventory and decisions. Keep provider payment semantics unchanged.
4. Add runtime context/banner and fixed prefix controls; keep business names editable and mark test order rows. Read installed Next.js runtime guides before root-layout changes.
5. Add MySQL/MariaDB isolated tests, environment contract tests, UI checks and baseline regressions. Existing regression fixtures explicitly select production; new tests cover the safe default. Update configuration and runbook, run lint/types/build/whitespace, package source. Obtain explicit approval before any cloud schema application if necessary; initial verification is isolated.


## Closure

Completed at user request on 2026-12-06. Final issue, specification and requirement coverage are recorded in issue.md, spec.md and requirements.md. Production migration/deployment and the explicit deferrals remain separate; closure performs no database or provider action.

## Pull request handoff

Generate pull-request.md from the completed issue/specification and recorded validation. Include the final MySQL/MariaDB and APP_ENV scope, data-preservation behavior, rollout requirements and deferred work. Validate local links and whitespace; no application changes or remote PR publication are part of this documentation request.
