import "server-only";

import { catalogueProduct } from "@/shared/database/catalogue";
import {
  catalogueSyncDependencies,
  withCatalogueStoreLock,
} from "@/shared/services/catalogue-sync";
import { anchorSku } from "@/shared/utils/anchor-sku";
import { AdminError } from "@/shared/utils/admin-error";

export async function synchronizeCatalogueAnchor(productId: string) {
  return withCatalogueStoreLock(async (client, storeId) => {
    const product = await catalogueProduct(productId, client);
    const receipt = (
      await client.query<{
        store_id: string;
        hostinger_product_id: string | null;
        state: string;
      }>("SELECT * FROM catalogue_anchors WHERE product_id=$1", [productId])
    ).rows[0];
    if (receipt && receipt.store_id !== storeId)
      throw new AdminError("The product anchor belongs to another store. Review its mapping.");
    if (receipt && !receipt.hostinger_product_id)
      throw new AdminError(
        "Anchor creation could not be confirmed. Review Hostinger before recovering the existing anchor; automatic duplicate creation is blocked.",
      );

    const api = catalogueSyncDependencies.catalogue();
    let remoteId = receipt?.hostinger_product_id;
    if (!receipt) {
      await client.query(
        "INSERT INTO catalogue_anchors(product_id,store_id,state) VALUES($1,$2,'pending')",
        [productId, storeId],
      );
      try {
        remoteId = await api.create({
          name: product.name,
          description: product.description,
          // The provider requires a positive creation price; this item stays draft.
          price: 1,
          currency: product.currency.toLowerCase(),
        });
        await client.query(
          "UPDATE catalogue_anchors SET hostinger_product_id=$2 WHERE product_id=$1",
          [productId, remoteId],
        );
      } catch {
        await client.query(
          "UPDATE catalogue_anchors SET state='uncertain' WHERE product_id=$1",
          [productId],
        );
        throw new AdminError("Anchor creation could not be confirmed. Review Hostinger before retrying; local changes are saved.");
      }
    }
    if (!remoteId) throw new AdminError("The product anchor has no confirmed Hostinger ID.");
    const mapped = await client.query(
      "SELECT 1 FROM catalogue_variants WHERE store_id=$1 AND hostinger_product_id=$2",
      [storeId, remoteId],
    );
    if (mapped.rowCount)
      throw new AdminError("The anchor is already used by a checkout SKU. Review its mapping.");

    await client.query("UPDATE catalogue_anchors SET state='pending' WHERE product_id=$1", [productId]);
    // Physical creation initially publishes. Hide the anchor before configuring it.
    await api.update(remoteId, {
      name: product.name,
      description: product.description,
      status: "draft",
    });
    const remote = await api.product(remoteId);
    if (remote.type !== "physical" || remote.variants.length !== 1)
      throw new AdminError("The anchor must be a physical product with one default variant.");
    const sku = anchorSku(productId, product.is_test);
    const variant = remote.variants[0];
    if (variant.sku !== sku || !variant.manage_inventory || variant.inventory_quantity !== 0)
      await api.updateVariant(remoteId, {
        variant_id: variant.id,
        sku,
        manage_inventory: true,
        inventory_quantity: 0,
      });
    const confirmed = await api.product(remoteId);
    if (
      confirmed.status !== "draft" ||
      confirmed.title !== product.name ||
      (confirmed.description !== undefined &&
        (confirmed.description ?? "") !== product.description) ||
      confirmed.variants.length !== 1 ||
      confirmed.variants[0].sku !== sku ||
      !confirmed.variants[0].manage_inventory ||
      confirmed.variants[0].inventory_quantity !== 0
    )
      throw new AdminError("Anchor details or zero-stock draft setup could not be verified.");
    await client.query(
      "UPDATE catalogue_anchors SET state='complete' WHERE product_id=$1 AND EXISTS(SELECT 1 FROM catalogue_products p WHERE p.id=$1 AND p.revision=$2)",
      [productId, product.revision],
    );
  });
}
