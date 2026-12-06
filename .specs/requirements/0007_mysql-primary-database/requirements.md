# Requirements

- R1: Compose uses persistent MySQL 8.4, a healthcheck and the application database/user. Replace PostgreSQL bootstrap/configuration and obsolete primary-database tooling; preserve RabbitMQ, proxy and inactive services.
- R2: Server-only pooled MySQL access uses MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER and MYSQL_PASSWORD. Preserve parameter binding, exact bigint handling, UTC timestamps, JSON/binary values and boolean contracts. Never log credentials.
- R3: Port every application SQL query, transaction, upsert, concurrency lock, integrity constraint and immutable audit rule to MySQL semantics without changing product behavior.
- R4: MySQL migration checks serialize execution, verify checksums, record incomplete attempts and refuse blind retries after partial DDL failure. Document that MySQL DDL cannot be rolled back as a batch.
- R5: Preserve legacy migrations unchanged in an archive. Provide an explicit empty-target transfer with source read-only snapshot, stable IDs/bytes/timestamps, FK-safe insertion and verification; preserve PostgreSQL data for rollback. Production cutover is not automatic.
- R6: Update scripts, environment examples, current documentation, diagnostics and tests; keep prior issue history unchanged.
- R7: Validate meaningful MySQL integration/regression tests, lint, types, production build, Compose configuration and whitespace. Record unavailable checks and cutover state accurately.

- R8: Preserve character-count limits for Unicode names, labels and audit notes; verify exact bigints, binary/JSON values, UTC reads and native duplicate-receipt affected counts.

## Production MariaDB follow-up

- R9: Support the configured MariaDB 11.8 production server while retaining MySQL 8.4 behavior and original migration checksums. Adapt only known DDL syntax differences, normalize JSON read values, and verify both engines against isolated fixtures.
- R10: Diagnose server version and migration state read-only. Failed-history guidance must distinguish interrupted DDL from checksum/legacy problems and expose only a sanitized error code and statement number for new failures.
- R11: Recover only the observed empty MariaDB initial-migration failure after strict schema-prefix validation; preserve existing tables and records, reject any unexpected schema/data/history and never bypass failed-state checks generally.

- R12: Investigate cloud-connected container logs, correct MySQL promise/session lifecycle errors, preserve cleanup of connection-scoped locks, and emit only safe connection-error identifiers. Verify live read-only requests and regression tests without database/provider writes.
- R13: For user-authorized product diagnostics, preserve uncertain receipts and surface only allowlisted provider network codes/HTTP status; verify an explicitly labeled draft test product through variants, image, category, inventory and synchronization without payments/orders.

## Shared-store application environment

- R14: Parse APP_ENV server-side at runtime. Only the exact string production selects production; missing, empty, typo/case variants and other values select test. Keep NODE_ENV independent. Display a test banner and non-editable markers in forms.
- R15: Persist immutable product/variant/draft test classification. Automatically and idempotently enforce [TEST] name / TEST- SKU prefixes at server write and provider boundaries; changing app mode or removing a marker in a forged request cannot promote a record. Preserve unmarked legacy records as production; backfill recognized existing test markers.
- R16: Scope catalogue, legacy drafts, availability/checkout, images, synchronization and admin writes to the selected environment. Verify linked/adopted external products belong to the same scope; never retag an unrelated production item from test mode.
- R17: Classify imported mapped orders as test/production/mixed using durable product associations and provider evidence. Label test orders in the app, exclude cross-environment allocations/decisions/refund edits and hold mixed orders for review. Scope checkout and creation receipt replay. Do not claim app tagging changes Hostinger native payment state or disables charges.
- R18: Add forward-only MySQL/MariaDB migration and enforce classification/prefix invariants. Validate missing/default/explicit production, tag tampering, environment switches, isolation, mixed orders and existing production behavior with isolated data and mocked provider writes. No automatic cloud migration or live-store mutation is needed for implementation testing.
