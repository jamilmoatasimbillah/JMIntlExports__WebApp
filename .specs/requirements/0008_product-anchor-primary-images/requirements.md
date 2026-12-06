# Requirements

- R1: Automatically create and persist a dedicated physical-product anchor, including for products without variants.
- R2: Synchronize product name, description and gallery to the anchor; keep it draft with tracked zero stock and exclude it from checkout/adoption.
- R3: Update the primary picture across every linked variant and the anchor concurrently; do not apply the existing three-variant limit to this fan-out.
- R4: Retain successful requests and report per-target failures; serialize synchronization runs and prevent blind duplicate creation/attachment after uncertain outcomes.
- R5: Preserve existing gallery receipts, categories, variant SKU mappings, pricing, stock and checkout policy.
- R6: Show anchor identity and accurate image-sync guidance in the admin editor.
- R7: Validate lint, types, production build, diff whitespace and meaningful synchronization/migration regressions.

Approved scope: user accepted the proposed anchor flow and parallel primary-picture updates; explicitly requested no category or SKU-linking changes.
