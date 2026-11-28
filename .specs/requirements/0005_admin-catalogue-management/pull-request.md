# ISSU-5: Add private catalogue administration and product galleries

Administrators can now manage the catalogue through protected application screens. New products remain private PostgreSQL-backed drafts until an explicit publication action; customers can browse multiple product pictures after publication.

## Changes

- Add email/password authentication with hashed passwords, opaque database-backed sessions, expiry/revocation, login throttling, origin checks, and server authorization.
- Add local category CRUD/assignments and public filtering, keeping Hostinger as the authority for product metadata, variant prices, and stock.
- Add product editing/archive, exact currency conversion, inventory validation, and separate recovery paths for provider and local writes.
- Add durable draft publication receipts and per-picture progress, skipping confirmed work and requiring review after uncertain remote outcomes.
- Support up to ten draft pictures or selected files per batch, private previews, draft main-picture selection/removal, and one-file requests with 15 MiB file/16 MiB action-body limits.
- Render safe, deduplicated public galleries with thumbnails, previous/next and keyboard navigation, and broken-image fallbacks.
- Add checksummed, ordered SQL migrations and dedicated create/status/check/run commands. Preserve legacy draft pictures with migration 0003.
- Log read-only startup connection results independently for PostgreSQL and public/private Hostinger APIs, with sanitized failures and no build-time probes.
- Document account, migration, upload, deployment, and recovery operations in separate guides.

## Validation

From apps/frontend:

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm run package:deploy
```

Latest full default suite: 24 passed, three opt-in database suites skipped. Isolated database suites were exercised separately during implementation, including legacy-picture migration preservation, transactional rollback, session/category constraints, and partial publication recovery. Provider writes were mocked. Browser checks verified multi-file draft saving/private previews/main selection, customer gallery controls, and 390px layouts. Local Docker startup reported successful PostgreSQL, storefront, and management connections. Lint, strict types, production build, source packaging, and git diff --check passed. See [progress.md](progress.md) for the verification history and scope.

## Release and limitations

- Supply reachable PostgreSQL settings, apply migrations through 0003_draft_picture_gallery.sql, and provision the real administrator before production admin use. Migration 0003 replaces legacy picture columns; avoid mixed old/new admin versions during the release.
- Configure ADMIN_ORIGIN and private HOSTINGER_API_TOKEN/HOSTINGER_STORE_ID for management operations. Public catalogue/checkout calls do not require a management token.
- Rebuild/redeploy configuration changes; source/public mounts alone do not update Docker's copied Next.js configuration.
- Product creation and picture attachment are separate remote operations: publication can leave a live product awaiting pictures. Uncertain writes require review, not blind retries.
- Categories are local; advanced warehouse management, published-picture deletion/reordering, automated schema rollback, and live deployment/payment verification are outside this issue. Provider concurrency limitations remain documented in the admin guide.

ISSU-5 was completed at the user's request on 2026-11-28. This description is a repository handoff document; it does not create or publish a remote pull request.
