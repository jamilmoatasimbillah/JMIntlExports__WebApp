import "server-only";

import { catalogueProduct } from "@/shared/database/catalogue";
import type { PoolClient } from "@/shared/database/mysql";
import {
  catalogueSyncDependencies,
  withCatalogueStoreLock,
} from "@/shared/services/catalogue-sync";
import type { CatalogueProduct } from "@/shared/types/catalogue";
import { AdminError } from "@/shared/utils/admin-error";

type Receipt = { image_id: string; state: string };
type ImageApi = ReturnType<typeof catalogueSyncDependencies.catalogue>;
type ImageContext = {
  client: PoolClient;
  storeId: string;
  product: CatalogueProduct;
  files: Map<string, File>;
  api: ImageApi;
};

async function receipts(context: ImageContext, remoteId: string) {
  return (await context.client.query<Receipt>(
    "SELECT image_id,state FROM catalogue_remote_images WHERE product_id=$1 AND store_id=$2 AND hostinger_product_id=$3",
    [context.product.id, context.storeId, remoteId],
  )).rows;
}

async function primaryReceipt(context: ImageContext, remoteId: string) {
  return (await context.client.query<Receipt>(
    "SELECT image_id,state FROM catalogue_primary_images WHERE product_id=$1 AND store_id=$2 AND hostinger_product_id=$3",
    [context.product.id, context.storeId, remoteId],
  )).rows[0];
}

async function copyAnchorGallery(context: ImageContext, remoteId: string) {
  const { client, product, storeId, files, api } = context;
  const copies = await receipts(context, remoteId);
  const previousPrimary = await primaryReceipt(context, remoteId);
  const warnings: string[] = [];
  if (copies.some((copy) => !product.images.some((image) => image.id === copy.image_id)))
    warnings.push("Removed local images may still exist in the anchor gallery; review remote copies.");
  if (previousPrimary && previousPrimary.state !== "complete")
    warnings.push("An earlier anchor thumbnail attachment is uncertain. Review Hostinger before recovery.");
  let uploads = 0;
  let pending = false;
  for (const image of product.images) {
    const copy = copies.find((row) => row.image_id === image.id);
    if (copy) {
      if (copy.state !== "complete") warnings.push("An anchor image attachment is uncertain. Review Hostinger before recovery.");
      continue;
    }
    if (previousPrimary?.image_id === image.id && previousPrimary.state !== "complete") continue;
    if (uploads >= 3) { pending = true; continue; }
    const file = files.get(image.id);
    if (!file) { pending = true; continue; }
    await client.query(
      "INSERT INTO catalogue_remote_images(product_id,store_id,hostinger_product_id,image_id,state) VALUES($1,$2,$3,$4,'pending')",
      [product.id, storeId, remoteId, image.id],
    );
    uploads++;
    try {
      // The anchor owns the gallery. Do not reattach an existing image merely to reorder it.
      await api.uploadImage(remoteId, file, image.is_primary);
      await client.query(
        "UPDATE catalogue_remote_images SET state='complete' WHERE store_id=$1 AND hostinger_product_id=$2 AND image_id=$3",
        [storeId, remoteId, image.id],
      );
    } catch {
      await client.query(
        "UPDATE catalogue_remote_images SET state='uncertain' WHERE store_id=$1 AND hostinger_product_id=$2 AND image_id=$3",
        [storeId, remoteId, image.id],
      );
      warnings.push("An anchor image copy could not be confirmed. Review Hostinger before recovery.");
      break;
    }
  }
  return { warnings, pending };
}

async function copyVariantMainImage(context: ImageContext, remoteId: string) {
  const { client, product, storeId, files, api } = context;
  const primary = product.images.find((image) => image.is_primary);
  const previous = await primaryReceipt(context, remoteId);
  const copies = await receipts(context, remoteId);
  if ((previous && previous.state !== "complete") || copies.some((copy) => copy.state !== "complete"))
    throw new AdminError("An image attachment is uncertain. Review Hostinger before recovery; no additional variant image was uploaded.");
  const remote = await api.product(remoteId);
  const media = remote.media ?? [];
  // The requested media include is omitted for products with no images.
  const hasRemoteImage = media.length > 0 || !!remote.thumbnail;
  if (!primary) {
    if (hasRemoteImage)
      throw new AdminError("The local gallery is empty. Remove the variant images in Hostinger Store Manager; image removal is unavailable through the API.");
    return { warnings: [], pending: false };
  }
  if (hasRemoteImage) {
    if (
      media.length === 1 &&
      media[0].type === "image" &&
      previous?.image_id === primary.id &&
      (!remote.thumbnail || remote.thumbnail === media[0].url)
    )
      return { warnings: [], pending: false };
    throw new AdminError(
      "Variant image replacement needs Hostinger Store Manager: remove its existing images there, then continue synchronization. The API cannot replace/remove images, so no additional image was uploaded.",
    );
  }
  const file = files.get(primary.id);
  if (!file) throw new AdminError("The main image changed during synchronization. Continue synchronization.");
  await client.query(
    "INSERT INTO catalogue_primary_images(product_id,store_id,hostinger_product_id,image_id,state) VALUES($1,$2,$3,$4,'pending') ON DUPLICATE KEY UPDATE image_id=$4,state='pending'",
    [product.id, storeId, remoteId, primary.id],
  );
  try {
    await api.uploadImage(remoteId, file, true);
    const confirmed = await api.product(remoteId);
    if (
      confirmed.media?.length !== 1 ||
      confirmed.media[0].type !== "image" ||
      !confirmed.media[0].is_thumbnail
    )
      throw new Error("The variant's single main image could not be verified.");
    await client.query(
      "INSERT INTO catalogue_remote_images(product_id,store_id,hostinger_product_id,image_id,state) VALUES($1,$2,$3,$4,'complete') ON DUPLICATE KEY UPDATE state='complete'",
      [product.id, storeId, remoteId, primary.id],
    );
    await client.query(
      "UPDATE catalogue_primary_images SET state='complete' WHERE store_id=$1 AND hostinger_product_id=$2 AND image_id=$3",
      [storeId, remoteId, primary.id],
    );
  } catch {
    await client.query(
      "UPDATE catalogue_primary_images SET state='uncertain' WHERE store_id=$1 AND hostinger_product_id=$2",
      [storeId, remoteId],
    );
    throw new AdminError("Main-image attachment could not be confirmed. Review this Hostinger variant before recovery; it will not be repeated automatically.");
  }
  return { warnings: [], pending: false };
}

/** A shared store lock serializes runs; independent variant image requests run in parallel. */
export async function synchronizeCatalogueGallery(productId: string) {
  return withCatalogueStoreLock(async (client, storeId) => {
    const product = await catalogueProduct(productId, client);
    const targets = product.variants
      .filter((variant) => variant.store_id === storeId && variant.hostinger_product_id)
      .map((variant) => ({ id: variant.hostinger_product_id!, label: variant.label, anchor: false }));
    if (product.anchor_product_id && product.anchor_store_id === storeId && product.anchor_state === "complete")
      targets.unshift({ id: product.anchor_product_id, label: "Product anchor", anchor: true });
    const bytes = await client.query<{ id: string; image_bytes: Buffer; content_type: string }>(
      "SELECT id,image_bytes,content_type FROM catalogue_images WHERE product_id=$1", [productId],
    );
    const files = new Map(bytes.rows.map((row) => [
      row.id, new File([new Uint8Array(row.image_bytes)], "catalogue-image", { type: row.content_type }),
    ]));
    const context = { client, product, storeId, files, api: catalogueSyncDependencies.catalogue() };
    const outcomes = await Promise.allSettled(targets.map((target) => target.anchor
      ? copyAnchorGallery(context, target.id)
      : copyVariantMainImage(context, target.id)));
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
