# Plan

1. Inspect official v2 schemas and the configured store; create/configure a custom channel if absent, without changing products, payments, or shipping.
2. Extend BaseApi to support public requests and sanitized POST failures. Add validated storefront provider and shared DTO/schema utilities; fetch public catalog on the server per request.
3. Build a responsive catalog with per-product quick checkout forms and co-located useLogic; call public checkout directly from the browser through the provider.
4. Add success/cancel return routes, loading/error UI, and durable setup documentation.
5. Test currency handling, provider contracts, availability, and error sanitization; verify live catalog and checkout session, then run required project checks.

## Completion

All implementation and validation steps are complete. User verified the result and requested closure on 2026-11-26. Local issue and pull request summaries accompany the completed central tracker entry.
