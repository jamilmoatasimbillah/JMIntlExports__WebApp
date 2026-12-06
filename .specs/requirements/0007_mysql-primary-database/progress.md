# Progress

- Read infrastructure and frontend mappings and workflow/API guides.
- Confirmed PostgreSQL underlies the full application, including immutable ledgers and order events; replacing only Compose would break application behavior.
- Docker access requires the environment's execution approval; no source database or external service has been changed.

## Deferred

Production deployment and remote database cutover are outside scope.

- Implemented server-only MySQL pool, native upserts/locking/JSON queries, timestamp bindings, integrity constraints and immutable audit triggers. PG driver is retained only for offline source transfer.
- Archived the original PostgreSQL migration SQL byte-for-byte. MySQL migration manager now records applying/failed states and blocks blind replay after partial DDL failure.
- Isolated MySQL 8.4 admin/session/draft suite, catalogue/inventory/order/refund suite, and migration concurrency/failure/checksum suite passed. Provider writes remain mocked.
- Added transactional empty-target transfer with row count/content verification and a controlled-cutover/recovery guide. Current docs/configuration now describe MySQL.
- All six opt-in MySQL database suites passed independently (admin, catalogue/order/refund, stock/drafts, gallery upgrade, automation/history upgrade, migration recovery).
- Real local PostgreSQL snapshot transfer passed into a disposable MySQL schema: 57 rows across 24 application tables verified, including rollback on injected mid-transfer failure and refusal of a populated target. Source was read-only and retained.
- Default regression suite: 34 passed, six opt-in suites skipped; UI suite: 12 passed. Types passed. Production build in progress.

## Local cutover and final validation

- Stopped local frontend writers; created `.data/backups/issu7-before-mysql.dump` and retained private `env_files/.env.frontend.issu7-postgres-backup`. Source PostgreSQL remains intact/running as a retained recovery source.
- Initial regular-account schema run correctly recorded a partial failure because binary logging restricts trigger creation. Automatic review rejected the combined global-security-setting/database-reset command. Used a safer recovery: left the global setting disabled, independently verified all 18 partial target application tables had zero rows, recreated only that empty target with approved execution, and applied the schema through the local DBA account. No user data was removed.
- Applied all 12 MySQL migrations, including forward-only Unicode constraint parity; migration:check passed. Transferred/verified all 57 source records across 24 tables using the regular account. Preserved IDs, password hashes, sessions, pictures, balances, mappings, order/refund events and posting sequences.
- Rebuilt/recreated local frontend. Startup reported MySQL, Hostinger storefront and Hostinger management connected. Storefront `/` and `/admin/login` both returned HTTP 200 on localhost:7880. No live commerce mutation/payment/order decision was used for validation.
- Final default suite: 36 passed, seven opt-in database tests skipped. UI suite: 12 passed. All six existing database suites passed independently, plus MySQL Unicode/value/receipt integration and real-source transfer tests. Transfer rerun with final migration/checksum validation passed again, including rollback and nonempty-target rejection.
- Lint, typecheck, production build, both development/production Compose configurations, source package generation, archive contents and git diff --check passed. All 11 legacy PostgreSQL migrations match their original committed bytes.
- Release ZIP regenerated at `apps/frontend/output/jmintl-frontend-v0.0.4.zip`. Production deployment/remote database changes remain separate; implementation is verified without formally closing the issue.

## Production failure investigation

- User reports migration 0001 failed against production; supplied server version 11.8.9-MariaDB-log.
- Read-only production queries confirmed connectivity, exactly one failed history entry and three empty application tables. REGEXP_LIKE probe returns ER_SP_DOES_NOT_EXIST; utf8mb4_0900_bin is supported. No production writes performed during diagnosis.
- Preparing MariaDB compatibility and a strict, non-destructive initial-schema recovery; original MySQL SQL/checksums remain unchanged.

- Added detected MariaDB DDL adaptation without rewriting applied migration files, runtime JSON alias decoding, read-only migration:diagnose, explicit failed-state guidance and safe statement/error codes.
- Reproduced the exact initial failure on disposable MariaDB 11.8. Guarded recovery tests passed, including refusal with existing account data or unexpected schema. Full 12-script application/idempotence passed. MariaDB catalogue/inventory/order/refund, admin/session/draft and stock/draft suites passed with mocked provider calls.
- Lint, types, 37 default tests and production build passed; eight database tests remain opt-in and were exercised selectively against isolated engines.

- MySQL migration integration suite passed after compatibility changes. Production read-only diagnostic confirms MariaDB dialect, only 0001 failed and 0002–0012 pending.
- Automatic approval review rejected production schema recovery/full migration because explicit user authorization was not yet recorded. Requested approval; no production snapshot/recovery command executed and production remains unchanged.

- User explicitly selected “Leave production unchanged.” Production recovery is deferred at the user's request; no production writes, schema snapshot, history repair or migration command executed. Compatibility/recovery fix committed as 58577f4; v0.0.5 source package regenerated and the user's version bump remains uncommitted. Disposable test containers removed.

## Cloud-connected local container logs

- User requested inspecting jmintl-frontend logs. Startup reports database and both Hostinger providers connected; later logs contain mysql2 Query.then misuse warnings and generic connection errors. Public/admin requests still return 200. Direct container SELECT 1 succeeds.
- Tracing the callback-based raw connection emitted by the promise pool's connection event and the application connection/release lifecycle. No cloud schema, records or provider settings changed.

- Captured the warning's stack: React development serializeDebugThenable traversed mysql2 native Query objects through the promise driver's resolved connection. Replaced promise-driver connection acquisition with callback-native operations wrapped in application promises, resolving only opaque clients/plain rows; native private fields hide driver state. Await UTC setup before use and destroy failed setup connections.
- Cloud server SELECT @@wait_timeout confirms 20-second idle lifetime. Pool now enables retirement with maxIdle=2 (<5 connection limit) and idleTimeout=10 seconds; previous maxIdle default disabled idle retirement and cloud connections closed first. Connection logs now include only safe symbolic error codes.
- Added regression tests for non-enumerable driver state, lock cleanup before release, failed-cleanup destruction and once-per-connection UTC initialization/failure handling. Lint/types, 39 default tests (eight opt-in suites skipped), production build and source packaging passed.
- Restarted local frontend and verified fresh authenticated product pages, image serving and storefront HTTP 200; subsequent logs show no promise misuse or dropped-idle-connection errors. No schema change or business-data/provider mutation used for verification (except authorized login session).
- Inspected Akhrot: private draft, zero variants/images; initial details-only save is current behavior. Inspected Kismis: two uncertain creation receipts without remote IDs, local quantities zero, 200g inactive. Complete current provider catalogue read returned zero records. Original creation failure status was not persisted, so its cause cannot be established from surviving receipts. No receipts reset and no provider writes performed. Asked whether the user wants a controlled 100g creation retry, explicitly describing real-store/duplicate risk; pending response.
