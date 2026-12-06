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
- User explicitly authorized controlled Kismis 100g creation recovery at INR 100, and additionally authorized creating a complete new product. New verification fixture will be clearly [TEST]-named, use test-prefixed SKUs, remain a draft, and exercise variants/image/local category/inventory/synchronization. Kismis 200g remains outside the controlled retry. No checkout, payment, or customer order is authorized.
- First authorized Kismis retry preserved its original receipt in a private backup, but did not obtain a confirmed creation ID. The provider error had no retained HTTP status. Keeping the uncertain guard intact while adding allowlisted network diagnostics and preparing the separately authorized complete [TEST] product.
- Complete authorized test product created as draft (391c4a6d-e71b-47c7-803e-d255fe7a1279), with 100g/200g test SKUs priced INR 100/200, synthetic balances 5/3, one copied image and one local test category. Both external physical products and image copies are confirmed synchronized. Browser readback verifies both balances/mappings. No order/payment created.
- Controlled Kismis 100g requests receive a definite Hostinger HTTP 400; no Kismis product ID is returned or found afterward. The successful complete product has a nonempty description, while Kismis sends an empty description. Testing omission of the optional empty creation field rather than inventing product content; original receipt remains guarded until an ID is confirmed.
- Root cause established with authorized live calls: Kismis physical creation with description="" returns HTTP 400; omitting that optional field succeeds. Subsequent metadata update with "" also returns 400 and null returns 422. Adapter now omits blank optional descriptions for create/update, preserving nonempty descriptions and existing remote text on empty updates. Updated operating guidance; empty remote descriptions must be cleared through Store Manager.
- Kismis100 creation confirmed as prod_01M95VDA1KDJKCDP3FTKTHVCYX, saved into the original receipt without deleting it. Initial metadata rejection preserved this ID. Used existing audited review with matching zero balances and resumed setup on that same ID; KISMIS100GM now synced, error=null. Kismis200 remains inactive/uncertain and was not retried.
- Added safe allowlisted API network codes/HTTP status to creation failure feedback without retaining raw Axios errors/credentials. Added request contract tests for omitted blank/preserved nonempty descriptions and error redaction/network-code allowlisting. Temporary live diagnostic scripts removed; private recovery evidence remains in ignored .data/backups.

- Final provider readback confirms three draft physical products: test 100g/200g with stocks 5/3 and Kismis100g with stock zero, each with one image and correct INR prices. Browser confirms Kismis100g Synced and complete [TEST] product with two synced variants, category and image. Container logs remain free of earlier promise/idle errors.
- Final lint/typecheck, 40 default tests (eight optional DB tests skipped), production build, source packaging and git diff --check passed. Source package v0.0.5 regenerated; hosted application code was not redeployed. User-owned package version edit remains uncommitted. No customer order/payment was placed. Inactive Kismis200 and automatic shared-store APP_ENV=test behavior remain separate work; the created fixture is explicitly labeled manually.

## APP_ENV implementation started

- User explicitly requests safe test default and APP_ENV=production opt-in, automatic prefixes and non-removable markers in the shared store.
- Read root/frontend guides and current catalogue/draft/order/provider boundaries. Persistent classification is required: deriving markers solely from current deployment mode would allow accidental promotion and cross-store writes.
- Implementation/testing will preserve cloud schema and live records until a separately authorized release step. Existing unmarked records retain production classification; canonical test markers are recognized by the migration.

APP_ENV implementation: added runtime safe-default parser, durable schema ownership and prefix constraints, guarded local/provider/draft writes, scoped catalogue/checkout/images, permanent order classification and mixed-order holds. Root runtime provider/banner and non-editable name/SKU markers are implemented. Fresh isolated MariaDB migration plus existing catalogue/order workflow passes; cloud schema and shared store remain unchanged. Continuing with explicit test-mode/tampering and MySQL upgrade coverage.


## APP_ENV implementation verified

- Only exact APP_ENV=production selects production. Root layout reads it per request via Next connection(), independently of NODE_ENV, and passes only the mode to the banner/form context.
- Migration 0013 classifies existing recognized test names/SKUs, retains production legacy data and freezes ownership with SQL-mode-independent triggers. Composite parent/variant FK and test prefix checks protect stored identity. Unmarked SKUs beneath marked legacy test products gain a unique bounded TEST- identifier and require sync review. Creation/image receipts inherit durable ownership; checkout receipts include the environment in their input hash and store is_test.
- Server/provider boundaries enforce canonical [TEST] names and TEST- SKUs. Test-draft publication completes its remote SKU markers after retaining the known creation ID and replays without creating again. Local catalogue/draft/category/image/checkout paths and legacy remote writes reject other-environment ownership.
- Orders use complete durable mappings, label test orders and retain mixed/unknown-item holds; they cannot clear review, allocate inventory, confirm/reject or edit refunds across scope. Provider-native test payments are not enabled or invented. Shared-store line items carry marked product names/SKUs; real payment methods can still charge.
- Validation passed: 43 default tests (10 explicitly optional DB checks skipped), 14 UI render tests, five environment/upgrade tests each on disposable MySQL 8.4 and MariaDB 11.8, existing full catalogue workflow on both engines, and existing admin authentication/draft/publication/category/remote-write regression on MariaDB. Lint, types, production build and git diff --check pass. Built-app HTTP checks verify the test banner appears in runtime test mode and disappears with APP_ENV=production using the same build.
- Legacy transfer supports the new target columns without querying absent PostgreSQL fields; canonical source test ownership is derived, and mismatched markers stop import for review. Script syntax checked; this follow-up did not run a new PostgreSQL transfer.
- Refreshed v0.0.5 source package and confirmed it includes 0013/runtime/UI files. Temporary test servers and disposable databases removed. No cloud migrations, live product/order writes, payment setting changes or deployment performed. Apply reviewed migration 0013 and restart/redeploy together before activating this release; cloud remains unchanged.


## User-requested closure — 2026-12-06

- Marked ISSU-7 Completed in the infrastructure tracker at the user's request.
- Generated issue.md and finalized spec.md and requirements.md around the delivered MySQL/MariaDB and APP_ENV scope. Preserved the existing implementation and validation history.
- Kept production migration 0013/deployment, earlier deferred production recovery, inactive Kismis 200g and provider category/payment limitations explicit. No database, product, order or hosting changes were made during closure.
- Documentation-only validation: document links and git diff --check; application tests/build were not rerun because no application code changed.

## Pull request description generated — 2026-12-06

- Added pull-request.md with the final PR title, problem/result, delivered changes, recorded verification, rollout requirements and explicit deferred work.
- Linked the issue/specification/requirements and distinguished prior authorized live product checks from isolated APP_ENV tests.
- Checked local document links and whitespace. Application tests/build were not rerun for this documentation-only change. No remote PR, deployment or database action was performed.
