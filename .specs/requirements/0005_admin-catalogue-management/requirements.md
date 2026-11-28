# ISSU-5 requirements and acceptance criteria

## Authentication

- R1: `/admin/login` provides labeled email/password fields, client and server validation, pending state, and generic invalid-credentials errors. Success redirects to `/admin/products`; authenticated visits to login redirect to products.
- R2: Every admin page and server operation validates an active, unexpired admin session. Anonymous pages redirect to login; data requests return an appropriate unauthorized response. Public catalogue and checkout remain accessible without login.
- R3: Passwords use a maintained password-hashing library. Sessions use random opaque tokens, hashed server-side storage, an eight-hour absolute lifetime, and HttpOnly/SameSite cookies with Secure in production. Login rotates the session; logout and password reset revoke sessions.
- R4: Login attempts are throttled using shared state. Cross-origin mutations are rejected. Credentials and session values never appear in logs, browser data, public environment variables, or shared caches.
- R5: Provide documented operator commands for initial admin creation and password reset with secure secret input. No default credentials or public registration exists.

## Categories

- R6: `/admin/categories` lists, creates, renames, and deletes application-owned flat categories. Names are trimmed and required; slugs are required and unique, with explicit validation for conflicts. Edits preserve category identity and assignments.
- R7: Admins can assign/unassign Hostinger products to multiple categories. Database constraints prevent duplicate assignments. Uncategorized products remain supported, and stale external IDs do not break lists.
- R8: Category deletion requires explicit confirmation and atomically removes its assignments without modifying Hostinger products. Clearly describe categories as application-owned; do not claim Hostinger collection synchronization.
- R9: The public catalogue supports these category filters across all matching published products, with correct pagination and empty results. Omit categories without published products. Preserve all existing public visibility and checkout rules. A category lookup failure permits the unfiltered catalogue to load with a recoverable filter error.

## Product management

- R10: `/admin/products` shows live product summaries with name, thumbnail when present, status, price/range, and stock summary. Search and status filters work with pagination; changing a filter resets the page.
- R11: New physical products are persisted as private local drafts with name, optional description, store currency, positive initial price, and optional picture. Saving a draft never publishes it. A separate confirmed Publish product action creates the Hostinger product once. Disable duplicate submission and reconcile ambiguous publication responses before any new remote creation.
- R12: Product editing updates supported name, description, draft/published/archived status, and local category memberships. Archive requires confirmation. Unsupported types/configurations are shown explicitly without a misleading save action. Permanent delete and variant creation/deletion are excluded.
- R13: Handle provider and local database saves as separate outcomes. If category assignment fails after product creation, keep the returned product ID and retry assignment without recreating the product. Reload successful saves from their owning system before showing confirmation.

## Prices and inventory

- R14: Identify existing variants by title/SKU and display prices with the actual currency and precision. Convert decimal user input exactly to integer minor units server-side; reject negative, malformed, excessive-precision, and unsafe-range values. Never assume all currencies have two decimal places.
- R15: Preserve unchanged currency price entries because Hostinger replaces a variant's price list. Validate the complete outbound payload server-side. Permit zero variant prices where the provider contract permits them.
- R16: Display and update nonnegative whole-unit stock and stock-tracking settings per variant. Distinguish untracked stock from tracked zero stock. Reject fractional/negative quantities and validate provider limits before submission.
- R17: Hostinger owns stock quantities and prices. Do not maintain a competing local balance, reserve stock, or decrement it on checkout return. Refresh edit values before a mutation and reject detectable stale changes; document any remaining race if the provider offers no conditional-write support.

## Integration, delivery, and verification

- R18: Management requests are server-only, use the existing BaseApi conventions and explicit configured store, validate responses, and sanitize errors. Respect rate limits and Retry-After; do not automatically retry non-idempotent writes after ambiguous failures.
- R19: Add versioned migrations using the existing PostgreSQL connection for identity/session/category data. Document apply/rollback limitations, admin provisioning/reset, expired-session cleanup, required environment names, and production database reachability. No credentials are committed.
- R20: Use thin App Router route shells, feature modules, strict TypeScript, `@/` imports, React state/Context, react-hook-form, Zod, and established shared UI. Read applicable project and installed Next.js guides before implementation.
- R21: All admin screens support keyboard interaction, labeled controls, visible focus, accessible validation/status feedback, mobile layouts, and loading/empty/error states. Pending actions prevent duplicate submission; errors preserve editable values.
- R22: Meaningfully verify session expiry/revocation, unauthorized writes, origin protection, throttle behavior, category constraints, partial-save recovery, exact currency conversion, complete price preservation, inventory validation, and provider error handling. Use isolated fixtures/test storage and mocked provider writes; do not change live store data to test.
- R23: Check public catalogue and checkout regressions, run lint, strict types, production build, and git diff --check, and record any limitation accurately. Update only the central infrastructure tracker. Deployment and live store changes require a separate request.

R1–R23 are implemented and locally verified as described in progress.md. Hostinger writes use mocked contract checks; production deployment and real account provisioning remain separate operational work. Conditional-write and category-enumeration limitations are documented in wiki/admin/README.md.

- R24: Provide migration create, status, check, and run commands. Validate filenames/order and checksums; report legacy unverified rows explicitly. Apply pending files transactionally and serialize competing runs. Preserve the admin migrate alias. Verify repeat runs, drift detection, transaction rollback, legacy adoption, and read-only status/check. No production schema is changed while developing this manager.

- R25: Reconcile current README/wiki/project mappings and environment examples with ISSU-5. Document login URLs, PG variables (DATABASE_URL is not supported), migration lifecycle and transactional limits, admin provisioning, and exact ADMIN_ORIGIN for direct and proxy access. Check documentation links and packaged instructions; preserve historical issue records.

- R26: Separate migration management from admin management, retain all operating instructions, and update current cross-links and packaged README links to the appropriate guide.

- R27: Support authenticated image upload for existing physical products and local drafts, with accessible file controls, local preview, pending/error feedback, safe retry, 15 MiB limits, and server-side format/content checks. Use server-only Hostinger signed multipart uploads and scan/attach, preserve existing images, and offer main-image selection. No secrets or signed fields reach browsers.
- R28: Save new products only as persistent local drafts until explicit publication. Allow draft detail/image editing and show drafts separately. Publish via durable single-creation receipts and retain the resulting remote ID during image failures; retry only attachment after confirmed creation. Disclose the remote creation/attachment sequence and avoid duplicate creates following uncertain responses. Preserve published-product editing and validate these behaviors with mocked remote writes and isolated PostgreSQL.

- R29: Support multiple draft pictures and multi-file selection for drafts/published products. Limit drafts and individual batches to ten pictures; validate each file and send one file per request. Allow draft main-picture selection/removal before publishing. Preserve legacy pictures/states via migration 0003; record publication progress per picture so retries skip confirmed attachments. Show partial upload/review states without silently repeating successful or uncertain writes.
- R30: Render an accessible customer gallery from public-channel images with safe deduplicated URLs, main-first order, thumbnails, previous/next and keyboard controls, count feedback, and missing/broken-image fallbacks. Category filtering and checkout continue to work; private/management-only images never feed the public gallery.

- R31: At Node.js runtime startup, independently check PostgreSQL with SELECT 1, public-channel metadata, and authenticated catalogue reads. Log success or sanitized failure/configuration guidance per service. Checks use existing connection/request timeouts, run in parallel, and do not abort startup, mutate data, run during production builds, or expose secrets. Document that startup connectivity does not verify schema readiness or continuous health.

## Acceptance status

R1–R31 are implemented and locally verified; ISSU-5 was closed at the user's request on 2026-11-28. Verification evidence and provider limitations are recorded in progress.md. Production deployment and provisioning are separate operations, not implied by issue closure.
