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
