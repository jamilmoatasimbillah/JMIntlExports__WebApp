# ISSU-8: Product anchors and shared primary pictures

Create one default Hostinger physical product for each local catalogue product. It is the shared-content anchor and stays a draft with tracked zero stock, separate from purchasable variant products. MySQL remains authoritative for details and images. On primary-picture changes, synchronize the anchor and all linked variant products in parallel in one synchronization run. Categories and existing SKU/checkout mappings remain unchanged.

Existing products gain an anchor on their next save or synchronization. Creation and image operations retain durable receipts to prevent blind duplicate requests after uncertain outcomes. No live deployment or bulk production backfill is included.
