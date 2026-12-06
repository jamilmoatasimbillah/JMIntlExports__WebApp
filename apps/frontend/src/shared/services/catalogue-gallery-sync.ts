import "server-only";

import { catalogueProduct } from "@/shared/database/catalogue";
import {
  catalogueSyncDependencies,
  withCatalogueStoreLock,
} from "@/shared/services/catalogue-sync";
import { AdminError } from "@/shared/utils/admin-error";

type Receipt = {
  image_id: string;
  state: string;
};

/** One store lock protects every target, while independent HTTP requests run concurrently. */
export async function synchronizeCatalogueGallery(productId: string) {
  return withCatalogueStoreLock(async (client, storeId) => {
    const product = await catalogueProduct(productId, client);
    const targets = product.variants
      .filter((variant) => variant.store_id === storeId && variant.hostinger_product_id)
      .map((variant) => ({ id: variant.hostinger_product_id!, label: variant.label }));
    if (product.anchor_product_id && product.anchor_store_id === storeId && product.anchor_state === "complete")
      targets.unshift({ id: product.anchor_product_id, label: "Product anchor" });
    const primary = product.images.find((image) => image.is_primary);
    const bytes = await client.query<{
      id: string;
      image_bytes: Buffer;
      content_type: string;
    }>("SELECT id,image_bytes,content_type FROM catalogue_images WHERE product_id=$1", [productId]);
    const files = new Map(bytes.rows.map((row) => [
      row.id,
      new File([new Uint8Array(row.image_bytes)], "catalogue-image", { type: row.content_type }),
    ]));
    const api = catalogueSyncDependencies.catalogue();
    const outcomes = await Promise.allSettled(targets.map(async (target) => {
      const warnings: string[] = [];
      let pending = false;
      let uploads = 0;
      const receipts = (await client.query<Receipt>(
        "SELECT image_id,state FROM catalogue_remote_images WHERE product_id=$1 AND store_id=$2 AND hostinger_product_id=$3",
        [productId, storeId, target.id],
      )).rows;
      const previous = (await client.query<Receipt>(
        "SELECT image_id,state FROM catalogue_primary_images WHERE product_id=$1 AND store_id=$2 AND hostinger_product_id=$3",
        [productId, storeId, target.id],
      )).rows[0];
      if (receipts.some((receipt) => !product.images.some((image) => image.id === receipt.image_id)))
        warnings.push("Removed local images may still exist in the Hostinger gallery; review remote copies.");
      if (previous && previous.state !== "complete")
        throw new AdminError("A primary-picture attachment has an uncertain outcome. Review Hostinger before recovery; it will not be repeated automatically.");

      if (primary && previous?.image_id !== primary.id) {
        const existing = receipts.find((receipt) => receipt.image_id === primary.id);
        if (existing && existing.state !== "complete")
          throw new AdminError("This image has an uncertain attachment. Review Hostinger before setting it as primary.");
        const file = files.get(primary.id);
        if (!file) throw new AdminError("The primary picture changed during synchronization. Continue synchronization.");
        await client.query(
          "INSERT INTO catalogue_primary_images(product_id,store_id,hostinger_product_id,image_id,state) VALUES($1,$2,$3,$4,'pending') ON DUPLICATE KEY UPDATE image_id=$4,state='pending'",
          [productId, storeId, target.id, primary.id],
        );
        try {
          // Reattaching an existing gallery image is the documented way to select it as thumbnail.
          await api.uploadImage(target.id, file, true);
          await client.query(
            "INSERT INTO catalogue_remote_images(product_id,store_id,hostinger_product_id,image_id,state) VALUES($1,$2,$3,$4,'complete') ON DUPLICATE KEY UPDATE state='complete'",
            [productId, storeId, target.id, primary.id],
          );
          await client.query(
            "UPDATE catalogue_primary_images SET state='complete' WHERE store_id=$1 AND hostinger_product_id=$2 AND image_id=$3",
            [storeId, target.id, primary.id],
          );
          uploads++;
        } catch {
          await client.query(
            "UPDATE catalogue_primary_images SET state='uncertain' WHERE store_id=$1 AND hostinger_product_id=$2",
            [storeId, target.id],
          );
          throw new AdminError("Primary-picture update could not be confirmed. Local changes are saved; review this Hostinger product before recovery.");
        }
      }

      for (const image of product.images.filter((image) => !image.is_primary)) {
        const receipt = receipts.find((row) => row.image_id === image.id);
        if (receipt) {
          if (receipt.state !== "complete")
            warnings.push("An image attachment has an uncertain outcome. Review Hostinger before recovery.");
          continue;
        }
        if (uploads >= 3) { pending = true; continue; }
        const file = files.get(image.id);
        if (!file) { pending = true; continue; }
        await client.query(
          "INSERT INTO catalogue_remote_images(product_id,store_id,hostinger_product_id,image_id,state) VALUES($1,$2,$3,$4,'pending')",
          [productId, storeId, target.id, image.id],
        );
        uploads++;
        try {
          await api.uploadImage(target.id, file, false);
          await client.query(
            "UPDATE catalogue_remote_images SET state='complete' WHERE store_id=$1 AND hostinger_product_id=$2 AND image_id=$3",
            [storeId, target.id, image.id],
          );
        } catch {
          await client.query(
            "UPDATE catalogue_remote_images SET state='uncertain' WHERE store_id=$1 AND hostinger_product_id=$2 AND image_id=$3",
            [storeId, target.id, image.id],
          );
          warnings.push("An image copy could not be confirmed. Review Hostinger before recovery.");
          break;
        }
      }
      return { warnings, pending };
    }));
    const warnings: string[] = [];
    let pending = false;
    outcomes.forEach((outcome, index) => {
      if (outcome.status === "rejected") {
        const message = outcome.reason instanceof AdminError
          ? outcome.reason.message
          : "Image synchronization failed. Local changes are saved; review Hostinger.";
        warnings.push(`${targets[index].label}: ${message}`);
      } else {
        warnings.push(...outcome.value.warnings.map((warning) => `${targets[index].label}: ${warning}`));
        pending ||= outcome.value.pending;
      }
    });
    return { warnings, pending };
  });
}
