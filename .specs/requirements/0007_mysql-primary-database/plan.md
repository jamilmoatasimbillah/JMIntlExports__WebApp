# Plan

1. Record scope and inspect all database usage and installed guides.
2. Implement MySQL pool/query contracts, native SQL and explicit session/transaction locking cleanup; update configuration and Compose.
3. Archive PostgreSQL migrations without rewriting them. Create equivalent MySQL migrations and a failure-aware checksum manager.
4. Add source-preserving transfer tooling and operational runbook. Exercise fresh schema and representative preserved data against isolated databases.
5. Adapt regression fixtures to MySQL, run required checks, update tracking and report local/production cutover boundaries.

MySQL uses InnoDB, utf8mb4 with case-sensitive comparisons, explicit foreign keys, generated nullable uniqueness for primary images, and immutable UPDATE/DELETE triggers. Keep exact bigint strings. Named locks are connection scoped and must be released before a pooled connection returns. Migration failure records survive implicit DDL commits.
