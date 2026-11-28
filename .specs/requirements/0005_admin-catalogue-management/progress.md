# ISSU-5 progress

## Status

Implemented and verified locally; ready for review. Deployment, production database connectivity, and production admin provisioning have not been performed. The issue has not been closed.

## Delivered

- Committed the specification and plan as `deaf4a9` before implementation.
- Added versioned, transactionally applied migrations for accounts, hashed sessions, shared login throttling, local categories/assignments, and durable creation receipts.
- Added hidden-password operator commands for migrations, account creation, password reset/session revocation, and expired authentication record cleanup.
- Implemented eight-hour opaque sessions, scrypt password hashes, origin validation, authorization on every management action, and protected route access.
- Added responsive admin login, category CRUD, physical product creation/editing/archive, variant prices, stock quantities, and stock tracking.
- Kept categories in PostgreSQL and products/prices/stock authoritative in Hostinger. Separate saves expose local assignment failures without repeating product creation.
- Added exact currency conversion, full currency-price preservation, stale-value detection, read-back after saves, and safe handling of ambiguous creation responses.
- Added public category filtering across the public sales channel, with unfiltered catalogue fallback when category data is unavailable.
- Read-only live inspection confirmed management summaries expose `title` and omit existing descriptions. Product editing preserves descriptions unless explicitly replaced.
- Disabled Next.js development Server Function argument logging after browser verification revealed that its default logging prints action arguments. Only disposable fixture credentials were used during that check.
- Added operator/configuration documentation and deployment-package inclusion of migrations/admin instructions. No dependencies or infrastructure services were added.

## Verification

- Lint, strict type checks, production webpack build, and standalone asset preparation passed.
- All 14 tests passed, including the explicitly enabled isolated-database suite. Coverage includes session expiry/rotation, cookie policy, unauthorized mutations, origin checks, throttling, revoked-token replay, password-reset revocation, category uniqueness/rollback/cascade, stale product/stock detection, creation receipts, failed assignment recovery, exact currency conversion, full price payloads, and existing checkout regressions.
- Applied migrations twice to a disposable `issu5_test` PostgreSQL database; second run safely skipped applied migrations. Provisioned a fixture account with hidden terminal prompts.
- Browser checks passed for login, live read-only management listing/editor values, local category creation/assignment, public category filtering, sign-out and anonymous-route redirection. Inspected category layout at 390px width.
- Tests mock all Hostinger writes. No live product, pricing, inventory, checkout/payment, or Hostinger collection changes were made.
- Final whitespace and deployment archive inclusion checks are recorded below after completion.

## Limits and operational work

- Production deployment and account provisioning require the documented environment, reachable PostgreSQL, migrations, and an operator-supplied admin email/password. No production credentials were created.
- Categories do not synchronize to Hostinger collections. Existing nonphysical products are listed but edited in Store Manager; variant creation/deletion, images, and permanent product deletion remain excluded.
- Hostinger conditional-write support is unverified. Refresh-and-compare detects changes before saving, but an order/stock update can race between the final read and write. Description changes are not detectable from the provider summary.
- Creation accepted remotely before a crash can leave a pending receipt requiring operator reconciliation; no automatic duplicate retry occurs.
- Public category enumeration is bounded at 20,000 products; failure falls back to unfiltered shopping.

## Final delivery checks

- `git diff --check` passed.
- Regenerated the source deployment ZIP and verified it includes migration 0001, the operator command, session implementation, and admin instructions. Adjusted the packaged root README's admin link.
- Final lint passed after the packaging/documentation changes; application types/build/tests had already passed after the last runtime changes.
- Stopped the local preview and removed the disposable test database/container. Existing project services and databases were not changed.

## Migration manager follow-up

Started the requested extension of the existing migration runner: dedicated generation/status/check/run, checksums, and explicit legacy adoption. Existing forward-only migration policy remains in place. Implemented and verified locally.

- Added migration:create/status/check/run with ordered SQL generation, SHA-256 history validation, advisory locking, and transactional application. Kept admin migrate compatibility.
- Legacy checksum-less rows are explicitly unverified and require reviewed --adopt-legacy. Status/check remain read-only; check exits nonzero for pending files.
- Passed generator/history unit checks and all three migration tests with an isolated PostgreSQL database. Confirmed two concurrent runs apply a migration only once and failed later SQL rolls back the entire pending batch.
- Verified real CLI status -> run -> check -> admin migrate against the disposable database using the repository's actual initial migration.
- Default suite passed 15 tests with the two opt-in database suites skipped. The migration database suite was separately enabled and passed. Existing admin/session behavior was unchanged.
- Lint, types, production build, whitespace checks, and source ZIP inclusion checks passed. No production schema was changed.

## Documentation reconciliation

Found obsolete foundation-only claims in the root README, foundation wiki, and frontend project mappings. Connection instructions omit explicit DATABASE_URL limitations; direct and Compose admin origins need separate examples. Updating current documentation without rewriting completed historical issues.

- Updated the root README, wiki index/foundation/integrations/storefront/deployment/admin guides, and frontend project mappings to reflect the implemented application.
- Added explicit login URLs, five-variable PG connection examples, DATABASE_URL limitations, migration release commands/rollback restrictions, initial admin provisioning, and production database reachability requirements.
- Added missing ADMIN_ORIGIN to the direct-development template and corrected the Compose example to port 7880. Ignored local environments were not changed. Documented production-mode HTTPS requirements.
- Packaged the complete wiki so cross-guide links resolve in the source ZIP. Checked local links in nine current documentation files and links in seven packaged documentation files; all passed.
- Lint, strict type checking, production build/standalone preparation, source packaging, and git diff --check passed. No runtime behavior, deployed configuration, database, or live store records changed.

## Separate operating guides

Splitting migration/schema operations from admin/account/catalogue operations at the user's request. Updating references and source-package links; validation pending.

- Created wiki/migrations/README.md for schema prerequisites, connection options, generation/status/check/run, checksums, legacy adoption, transactional rollback/recovery, and migration test instructions.
- Kept login, account creation/reset/cleanup, session policy, and catalogue operations in wiki/admin/README.md with migration prerequisites linked separately.
- Updated root/wiki/deployment/integration links and packaged README rewriting; regenerated the ZIP and verified both guides and all local/package document links.
- Lint, types, production build/standalone preparation, and git diff --check passed. No runtime or database changes.

## Pictures and publication follow-up

Started requested image uploads and explicit publication. Verified Hostinger's upload contract without uploading/attaching an image: signed multipart POST to storage.googleapis.com, form fields/object_name/max_bytes. API upload grant permits 30 MiB; application remains capped at 15 MiB to match attachment guidance. New products will be local drafts until an explicit publish action because Hostinger physical creation publishes immediately. No live product records changed.

- Implemented migration 0002 for private local drafts and bounded picture bytes, with revision checks, publication receipts, and per-draft locks.
- Product creation now saves a local draft; only Publish product creates remotely. Publication records the remote ID before image attachment so safe retries cannot recreate the product. Ambiguous attachment results require review rather than automatic repetition.
- Added validated signed multipart uploads through a separate credential-free storage provider, existing-product picture/main-image controls, local draft picture previews, and authenticated no-store draft image responses.
- Added tests for MIME/signature/size validation, upload origin restrictions, credential isolation, failed uploads/attachments, local-only creation, explicit single publication, concurrent publishers, private previews, and picture failure recovery.
- Applied both migrations to the disposable database; the opt-in admin suite and normal tests passed (20 passed, migration database suite skipped). Browser verification and final documentation/checks are in progress.

## Pictures/publication delivery verification

- Browser verified selecting a fixture picture, saving it with a private draft, loading the authenticated saved preview, editing draft details, blocking publication with unsaved edits, and displaying an explicit publication confirmation. The confirmation was dismissed; no live product was created or image attached. Phone-width layout had no horizontal overflow.
- Final opt-in admin/picture/publication tests passed: 20 passed, the unrelated opt-in migration database suite skipped. Existing currency/checkout/provider tests also passed. Concurrency, uncertain creation, safe image retry, and no-repeat uncertain attachment behavior were tested with mocked Hostinger writes.
- Final lint, strict types, production webpack build/standalone preparation, doc links, source ZIP contents, and git diff --check passed. Rebuilt the ZIP with migration 0002, private draft/image code, and updated separate admin/migration guides.
- Local preview stopped and disposable test database removed. No existing project service, production database, live product, price, stock, picture, or payment data was changed.
- Deployment requires applying migration 0002 before using the updated admin screens. New drafts have one private saved picture; additional gallery pictures can be uploaded after publication. Creation and image attachment are separate provider operations, so a failed attachment may leave the intentionally published product without its picture; the UI and guide explain recovery.

## Multiple pictures and storefront gallery

Started multi-picture drafts, batch selection, and public customer galleries. Read-only inspection confirmed public products provide images as objects with url/order/type; public galleries can use this data without management credentials. Implementation and validation in progress.

- Added migration 0003 to backfill legacy pictures into separate draft picture records, preserving bytes/main selection/uncertain states. The repeatable isolated upgrade test passed.
- Implemented draft gallery main selection/removal, ten-picture bounds, sequential multi-file uploads with remaining-file/review feedback, and per-picture publication progress. Publication attaches one picture per request and skips confirmed attachments on retry.
- Added public image-field parsing, safe main-first deduplication, and customer thumbnail/previous-next/keyboard gallery controls. Public metadata remains sales-channel scoped.
- Opt-in admin/database tests and gallery/checkout regressions passed (23 passed; two other opt-in suites skipped). Browser checks and final guides/package validation are next.

## Multiple-picture delivery verification

- Browser verified multi-file selection with two previews, sequential saving of both private pictures, successful authenticated preview loads, and choosing the second draft picture as main. Publishing remained explicit and no live test product or picture was created.
- Customer gallery browser checks used a temporary local fixture page with three public image URLs; verified next/previous, Left-arrow navigation, thumbnail selection, picture counts, and 390px layout without horizontal overflow. Removed the fixture route before final builds/package validation.
- Final opt-in admin/database and normal suite passed: 23 passed, two other opt-in database suites skipped. The dedicated legacy-gallery upgrade suite was separately enabled and passed. Tests include ten-picture bounds, main/removal constraints, cross-draft preview isolation, multi-picture partial publication recovery, no repeat of confirmed attachments, safe public URL normalization, malformed-gallery fallback, public API image parsing, and checkout regressions.
- Lint, strict types, production build/standalone preparation, source ZIP creation, documentation links, package contents, and git diff --check passed. Migration 0003 and gallery code are present in the ZIP; the temporary fixture is absent.
- Updated separate admin/migration guides and storefront/deployment instructions. Production requires migration 0003 in a controlled release; legacy single-picture columns are replaced after preserving existing picture data/states. No existing infrastructure definitions, production database, or live store records changed.

## Upload request-limit recovery

- Confirmed the running development container had an older next.config.mjs without serverActions.bodySizeLimit; source already configured 16mb for 15 MiB files. Source/public bind mounts had applied UI changes without updating the image configuration.
- Rebuilt and recreated only the frontend with docker compose up -d --build --no-deps frontend. Verified Next.js effective configuration is 16mb and /admin/login returns HTTP 200. No live upload or product write was performed.
- Documented rebuild/redeploy recovery in the deployment guide. Preserved the user's unrelated local Nginx target edit.
- Lint and production build passed. The concurrent standalone type check encountered generated files being replaced by the build; rerunning it after the build passed. git diff --check passed.

## Startup connection diagnostics

- Added Node.js-only Next.js startup instrumentation and independent, read-only probes for PostgreSQL SELECT 1, public-channel metadata, and authenticated product listing. Existing timeout-bounded providers are reused; failures log only fixed guidance and do not throw or expose raw errors/values. Production build skips probes.
- Tests passed: 24 passed, three opt-in database suites skipped. New tests exercise parallel independent outcomes, synchronous/asynchronous failures, all-services-down behavior, and secret redaction. Lint, strict types, production build and source packaging passed.
- Rebuilt/restarted the local frontend and observed connected messages for all three services. Reads only; no migrations or remote catalogue writes. Production hosting has not been deployed.
- Documented messages/limits and clarified that Hostinger hosting still requires management credentials for custom admin writes, while public catalogue/checkout do not. Preserved the unrelated local Nginx edit.

## Issue closure — 2026-11-28

- User requested completion and complementary files. Marked ISSU-5 completed in the central tracker and reconciled spec/requirements/plan/todo acceptance status.
- Added issue.md and pull-request.md summarizing the final scope, verification evidence, release requirements, and remaining operational work.
- Closure changes are documentation only; prior implementation validation remains applicable. Checked local closure-document links and git diff --check. Preserved the pre-existing package.json version edit outside this commit.
