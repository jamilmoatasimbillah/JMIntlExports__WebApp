# ISSU-8: Product anchors and shared primary pictures

Status: Completed at user request on 2026-12-07. Automatic image replacement and public deployment remain deferred as documented in [issue.md](issue.md).

Create one default Hostinger physical product for each local catalogue product. It is the shared-content anchor and stays a draft with tracked zero stock, separate from purchasable variant products. MySQL remains authoritative for details and images. The latest image policy keeps the full gallery on the anchor and only the main image on each variant. Empty variants initialize concurrently; existing-image replacement is reported as provider-blocked rather than appending another image. Categories and existing SKU/checkout mappings remain unchanged.

Existing products gain an anchor on their next save or synchronization. Creation and image operations retain durable receipts to prevent blind duplicate requests after uncertain outcomes. No live deployment or bulk production backfill is included.

## Hosted test-mode follow-up

Investigate newly created hosted products missing [TEST] when APP_ENV is not production. Compare the supplied hosted product with local runtime and source packages. Prepare a current verified source package, preserve existing product ownership, and identify the release action required for the hosted app. Deployment method/access must be established before changing hosting.

## Local form verification follow-up

Verify the default-test new-product form in the authenticated local app. During inspection, intermittent remote MySQL connection AggregateErrors break development rendering with a secondary null-iteration error and incomplete HTTP stream. Normalize only aggregate connection failures to a plain safe error so the existing admin error boundary can render and retry; retain the test-prefix policy and existing data ownership.

## Anchor and variant image policy

The default anchor holds the entire local gallery. Each packaged variant must hold only the current main image. Main-image changes require replacement, never attachment of a second variant image. The public Hostinger API currently exposes attach/thumbnail operations but no documented image deletion or replacement endpoint. Implement the supported gallery split, and surface an explicit manual-replacement/cleanup status for existing variant images instead of silently appending duplicates or replacing product/SKU identities. The supplied [TEST] Akhrot product is authorized for focused validation.

## Hostinger SKU length correction

Honor the observed 30-character Hostinger SKU limit, including TEST-. Generate compact stable anchor SKUs and correct existing anchor SKUs on synchronization without changing physical product/checkout IDs. Reject oversize user SKUs before saving or sending them; preserve historical stored SKU values until explicitly edited.
