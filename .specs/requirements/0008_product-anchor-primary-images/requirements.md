# Requirements

Status: Completed at user request on 2026-12-07. Automatic image replacement and public deployment remain deferred as documented in [issue.md](issue.md).

- R1: Automatically create and persist a dedicated physical-product anchor, including for products without variants.
- R2: Synchronize product name, description and gallery to the anchor; keep it draft with tracked zero stock and exclude it from checkout/adoption.
- R3: Initialize variant main images concurrently without the three-variant provisioning limit. Replacement must preserve the single-image rule; automatic replacement remains provider-blocked under the refined R10–R12 policy.
- R4: Retain successful requests and report per-target failures; serialize synchronization runs and prevent blind duplicate creation/attachment after uncertain outcomes.
- R5: Preserve existing gallery receipts, categories, variant SKU mappings, pricing, stock and checkout policy.
- R6: Show anchor identity and accurate image-sync guidance in the admin editor.
- R7: Validate lint, types, production build, diff whitespace and meaningful synchronization/migration regressions.

Approved scope: user accepted the proposed anchor flow and parallel primary-picture updates; explicitly requested no category or SKU-linking changes.

- R8: Diagnose the reported hosted test-mode mismatch and prepare a current release containing default-test mode and ISSU-8 changes. Do not silently reclassify existing production products.

- R9: Verify the local form's test marker and prevent raw aggregate database connection errors from breaking development page streaming. Preserve non-aggregate database errors and test/production policy.

- R10: Copy all local images only to the default anchor; copy only the main image to a variant with no existing image.
- R11: Never append a second variant image when the main image changes. Preserve mappings and report manual replacement/cleanup when the provider cannot perform replacement. Treat fully automatic replacement as provider-blocked until a supported endpoint exists.
- R12: Check actual remote image counts, detect legacy multi-image variants, keep uncertain attachments protected, and validate using the supplied test product without deleting/recreating products or SKUs.

- R13: Generated anchor SKUs and new SKU writes must fit 30 characters including TEST-. Use stable compact anchor identifiers; do not truncate user-entered SKUs or recreate remote products.
