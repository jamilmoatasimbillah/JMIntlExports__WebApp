# ISSU-6: Improve catalogue, inventory and order administration

## Problem

Administrators needed a clearer, more professional way to manage products, packaged variants, images and inventory. The product catalogue needed to be independent of Hostinger's physical checkout items, and paid orders needed an explicit admin confirmation step with traceable refund follow-up when required.

## Delivered outcome

- Independent product catalogue, variant/SKU details, image galleries and inventory history in PostgreSQL.
- Automatic Hostinger physical-product creation per variant, named `{product_name} - {variant_name}`, with saved mappings and recovery rather than normal manual ID entry.
- Improved administration tables, navigation, product forms and multi-image selection/review/save flow.
- Storefront product/variant listings and price ranges, with explicit variant selection and Hostinger payment before admin stock confirmation.
- Admin order confirmation that allocates local inventory once, and audited rejection without silently issuing a refund.
- Order details with payment, fulfillment, customer/delivery information and a permanent event timeline.
- Refund follow-up shown when relevant: compact active summaries, focused progress editor and retained completed/cancelled history. Operator-recorded amounts remain distinct from Hostinger-reported refunds.

## Acceptance and closure

Completed at the user's request on 2026-11-29. Automated checks, isolated database/provider tests and local browser checks support the delivered workflows; exact evidence is in [progress.md](progress.md). The final implementation checkpoint is `9b0efa1`.

Automatic Hostinger category creation/rename remains blocked because the verified provider API does not expose that operation. Actual refunds are processed externally; the application records progress and evidence. Production deployment, remaining image-picker/accessibility checks and broader storefront redesign are separate follow-up work. These limits remain documented rather than being marked implemented by this closure.
