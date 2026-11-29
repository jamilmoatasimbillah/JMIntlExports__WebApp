import "server-only";

import { getMysqlPool } from "@/shared/database/mysql";
import { catalogueProduct } from "@/shared/database/catalogue";
import {
  catalogueSyncDependencies,
  createCatalogueRemoteSku,
  syncCatalogueVariant,
  withCatalogueStoreLock,
} from "@/shared/services/catalogue-sync";
import { AdminError } from "@/shared/utils/admin-error";
import type { CatalogueProduct } from "@/shared/types/catalogue";

function safeMessage(error: unknown) {
  return error instanceof AdminError
    ? error.message
    : "Hostinger could not confirm this operation. Local changes are saved; review synchronization before retrying.";
}

function galleryVersion(product: CatalogueProduct) {
  return JSON.stringify(
    product.images.map((image) => [image.id, image.is_primary]),
  );
}

async function copyGallery(variantId: string) {
  return withCatalogueStoreLock(async (client, storeId) => {
    const row = (
      await client.query<{
        product_id: string;
        store_id: string;
        hostinger_product_id: string;
      }>(
        "SELECT product_id,store_id,hostinger_product_id FROM catalogue_variants WHERE id=$1",
        [variantId],
      )
    ).rows[0];
    if (!row?.hostinger_product_id || row.store_id !== storeId)
      throw new AdminError(
        "The physical product is not ready for image synchronization.",
      );
    const product = await catalogueProduct(row.product_id, client);
    const receipts = (
      await client.query<{
        image_id: string;
        state: string;
        is_primary: boolean;
        store_id: string;
        hostinger_product_id: string;
      }>("SELECT * FROM catalogue_image_copies WHERE variant_id=$1", [
        variantId,
      ])
    ).rows;
    const warnings: string[] = [];
    if (
      receipts.some(
        (receipt) =>
          !product.images.some(
            (image) =>
              image.id === receipt.image_id &&
              image.is_primary === receipt.is_primary,
          ),
      )
    )
      warnings.push(
        "The local gallery changed. Existing Hostinger images need review because remote image removal and reordering are unavailable through the documented API.",
      );
    if (
      receipts.some(
        (receipt) =>
          receipt.store_id !== storeId ||
          receipt.hostinger_product_id !== row.hostinger_product_id,
      )
    )
      throw new AdminError(
        "Image receipts belong to a different store or physical product. Review the mapping.",
      );
    const api = catalogueSyncDependencies.catalogue();
    let uploads = 0;
    for (const image of product.images) {
      const receipt = receipts.find((item) => item.image_id === image.id);
      if (receipt) {
        if (receipt.state !== "complete")
          warnings.push(
            "An image attachment has an uncertain outcome. Review Hostinger before attempting recovery; it will not be uploaded again automatically.",
          );
        continue;
      }
      if (uploads >= 3) continue;
      const bytes = (
        await client.query<{ image_bytes: Buffer; content_type: string }>(
          "SELECT image_bytes,content_type FROM catalogue_images WHERE id=$1 AND product_id=$2",
          [image.id, product.id],
        )
      ).rows[0];
      if (!bytes) continue;
      // Commit intent before the network request. Even process termination must not
      // allow a blind duplicate attachment on the next run.
      const inserted = await client.query(
        "INSERT INTO catalogue_image_copies(variant_id,image_id,store_id,hostinger_product_id,state,is_primary) VALUES($1,$2,$3,$4,'pending',$5) ON DUPLICATE KEY UPDATE variant_id=variant_id",
        [
          variantId,
          image.id,
          storeId,
          row.hostinger_product_id,
          image.is_primary,
        ],
      );
      if (!inserted.rowCount) continue;
      uploads++;
      try {
        await api.uploadImage(
          row.hostinger_product_id,
          new File([new Uint8Array(bytes.image_bytes)], "catalogue-image", {
            type: bytes.content_type,
          }),
          image.is_primary,
        );
        await client.query(
          "UPDATE catalogue_image_copies SET state='complete' WHERE variant_id=$1 AND image_id=$2",
          [variantId, image.id],
        );
      } catch {
        await client.query(
          "UPDATE catalogue_image_copies SET state='uncertain' WHERE variant_id=$1 AND image_id=$2",
          [variantId, image.id],
        );
        warnings.push(
          "An image copy could not be confirmed. The local gallery is saved; review Hostinger before recovering the attachment.",
        );
        break;
      }
    }
    return warnings;
  });
}

/** Local commits happen before this bounded, resumable provider work. */
export async function synchronizeCatalogueProduct(
  productId: string,
  variantId?: string,
) {
  const pool = getMysqlPool();
  const snapshot = await catalogueProduct(productId);
  const warnings: string[] = [];
  const selected = snapshot.variants.filter(
    (variant) => !variantId || variant.id === variantId,
  );
  // Process work before already-synchronized rows so repeated continuation calls
  // cannot starve a later variant or a later gallery image.
  const copies = (
    await pool.query<{ variant_id: string; image_id: string; state: string }>(
      "SELECT r.variant_id,r.image_id,r.state FROM catalogue_image_copies r JOIN catalogue_variants v ON v.id=r.variant_id WHERE v.product_id=$1",
      [productId],
    )
  ).rows;
  const needsWork = (id: string) =>
    snapshot.images.some(
      (image) =>
        !copies.some(
          (receipt) =>
            receipt.variant_id === id && receipt.image_id === image.id,
        ),
    );
  const candidates = selected.filter(
    (variant) =>
      ["pending", "unlinked"].includes(variant.sync_state) ||
      (variant.sync_state === "synced" && needsWork(variant.id)),
  );
  // Blocked records go after actionable work, so one uncertain creation cannot
  // starve the later variants on every continuation request.
  const batch = [
    ...candidates,
    ...selected.filter((variant) => !candidates.includes(variant)),
  ].slice(0, 3);
  for (const candidate of batch) {
    try {
      let product = await catalogueProduct(productId);
      let variant = product.variants.find((item) => item.id === candidate.id)!;
      if (!variant.checkout_reference_id) {
        product = await createCatalogueRemoteSku(variant.id, variant.revision);
        variant = product.variants.find((item) => item.id === candidate.id)!;
      }
      if (variant.sync_state !== "synced")
        await syncCatalogueVariant(variant.id, variant.revision);
      warnings.push(...(await copyGallery(variant.id)));
    } catch (error) {
      const message = safeMessage(error);
      warnings.push(`${candidate.label}: ${message}`);
      await pool.query(
        "UPDATE catalogue_variants SET sync_error=$2,sync_state=CASE WHEN checkout_reference_id IS NULL AND EXISTS(SELECT 1 FROM catalogue_provisioning r WHERE r.variant_id=$1 AND r.state IN ('pending','uncertain')) THEN 'uncertain' ELSE sync_state END WHERE id=$1",
        [candidate.id, message],
      );
    }
  }
  const current = await catalogueProduct(productId);
  const allCopies = (
    await pool.query<{
      variant_id: string;
      image_id: string;
      state: string;
      is_primary: boolean;
    }>(
      "SELECT r.variant_id,r.image_id,r.state,r.is_primary FROM catalogue_image_copies r JOIN catalogue_variants v ON v.id=r.variant_id WHERE v.product_id=$1",
      [productId],
    )
  ).rows;
  if (
    allCopies.some(
      (receipt) =>
        receipt.state !== "complete" ||
        !current.images.some(
          (image) =>
            image.id === receipt.image_id &&
            image.is_primary === receipt.is_primary,
        ),
    )
  )
    warnings.push(
      "Hostinger image attachments need review. Local gallery changes remain saved.",
    );
  const held = current.variants.filter(
    (variant) =>
      variant.order_review ||
      ["review", "uncertain"].includes(variant.sync_state),
  );
  if (held.length)
    warnings.push(
      `Variants need review before automatic synchronization can continue: ${held.map((variant) => variant.label).join(", ")}.`,
    );
  const remaining = current.variants.some(
    (variant) =>
      ["pending", "unlinked"].includes(variant.sync_state) ||
      (variant.sync_state === "synced" &&
        current.images.some(
          (image) =>
            !allCopies.some(
              (receipt) =>
                receipt.variant_id === variant.id &&
                receipt.image_id === image.id,
            ),
        )),
  );
  const changed =
    current.automation_version !== snapshot.automation_version ||
    galleryVersion(current) !== galleryVersion(snapshot);
  const state = warnings.length
    ? "review"
    : remaining || changed
      ? "pending"
      : "partial";
  const message = [
    ...new Set(warnings),
    ...(remaining || changed
      ? [
          "More synchronization is pending. Continue synchronization to process the remaining work.",
        ]
      : []),
  ].join(" ");
  await pool.query(
    "UPDATE catalogue_products SET automation_state=$2,automation_error=$3,category_sync_state='unsupported' WHERE id=$1 AND CAST(updated_at AS CHAR)=$4",
    [productId, state, message || null, current.automation_version],
  );
  return catalogueProduct(productId);
}

/** Preserve a successful local save even when configuration/network/setup fails. */
export async function automateSavedCatalogue(
  product: CatalogueProduct,
  variantId?: string,
) {
  try {
    return await synchronizeCatalogueProduct(product.id, variantId);
  } catch (error) {
    const message = safeMessage(error);
    try {
      await getMysqlPool().query(
        "UPDATE catalogue_products SET automation_state='pending',automation_error=$2 WHERE id=$1 AND CAST(updated_at AS CHAR)=$3",
        [product.id, message, product.automation_version],
      );
      return await catalogueProduct(product.id);
    } catch {
      return {
        ...product,
        automation_state: "pending" as const,
        automation_error: message,
      };
    }
  }
}
