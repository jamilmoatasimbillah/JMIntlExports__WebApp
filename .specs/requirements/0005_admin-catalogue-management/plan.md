# ISSU-5 implementation plan

1. Discovery and specification: completed. Record API capabilities, local category ownership, Hostinger stock/price ownership, and initial admin scope.
2. Inspect implementation context: read applicable shared frontend topic guides, project mappings, installed Next.js authentication/cookie/caching guides, database/provider code, and current authoritative API schemas. Identify provider concurrency guarantees and limits.
3. Persistence and authentication: add versioned migrations, secure admin provisioning/reset, password hashing, session lifecycle, login throttling, origin protection, and protected server access. Verify against isolated storage.
4. Category management: implement local category CRUD and assignments, constraints, deletion confirmation, and public filtering across all matching products.
5. Product administration: implement search, pagination, supported physical creation/editing/status changes, and recoverable separate outcomes for Hostinger and local assignments.
6. Price and inventory administration: implement variant views, exact currency conversion, complete price preservation, stock validation, refresh/reconciliation, and safe provider error handling.
7. Verification and documentation: run focused behavioral/security checks, public regression checks, lint, types, production build, and diff checks. Document configuration, migrations, provisioning, operational limits, and results.

Implementation must not silently expand into deployment, live catalogue mutation for testing, orders, warehouse management, or collection synchronization.

## Delivery status

Steps 1–7 are implemented and verified locally. See progress.md for evidence and provider limits. Production deployment and real account provisioning remain separate operational work.

## Migration manager follow-up

Extract the runner to shared/database/migrations.ts; add scripts/migrations.ts and npm commands, preserve admin migrate compatibility, add isolated verification, and update operating instructions. Completed locally.

## Documentation reconciliation

Audit current root/wiki/mapping documents and environment examples; replace obsolete foundation-only claims, align admin/connection/migration instructions, validate local links and the rebuilt source package. Completed.

## Separate operating guides

Move schema lifecycle instructions into wiki/migrations/README.md; retain accounts/catalogue in wiki/admin/README.md, update entry points and packaged README links, then validate both document trees. Completed.

## Pictures and publication follow-up

Add migration 0002 for local drafts/image bytes; extend providers for signed multipart upload and attach; add draft persistence and publish orchestration with existing durable creation receipts; implement draft/image forms and previews; update documentation and verify migration/security/provider/UI behavior. Completed locally.

## Multiple pictures and storefront gallery

Add migration 0003 with legacy picture backfill and per-picture records; extend private gallery management/publication and batch-selection forms; retain public API image fields and build accessible storefront gallery; verify migration preservation, partial retries, privacy, gallery behavior, docs, and release package. Completed locally.

## Upload request-limit diagnosis

Inspect the running Docker configuration against source, rebuild only the frontend to apply the existing 16 MiB request limit, and document stale-image recovery. Preserve unrelated local proxy edits.

## Startup connection diagnostics

Use Next.js instrumentation.register with a Node.js/runtime guard. Share a small diagnostic runner with injected probes for outcome/redaction tests; concrete probes use the existing PostgreSQL pool and BaseApi providers. Add a lightweight public metadata probe, document messages/limitations, verify tests/lint/types/build and local container startup, then regenerate the source package.

## Closure

Completed on 2026-11-28 at the user's request. All implementation/follow-up work and local checks are complete. Added issue.md and pull-request.md as the complementary handoff documents. Production deployment and provisioning remain separate operational work.
