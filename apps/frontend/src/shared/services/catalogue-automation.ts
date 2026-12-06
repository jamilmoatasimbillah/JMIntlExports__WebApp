import "server-only";

import { getMysqlPool } from "@/shared/database/mysql";
import { catalogueProduct } from "@/shared/database/catalogue";
import {
  createCatalogueRemoteSku,
  syncCatalogueVariant,
} from "@/shared/services/catalogue-sync";
import { synchronizeCatalogueAnchor } from "@/shared/services/catalogue-anchor";
import { synchronizeCatalogueGallery } from "@/shared/services/catalogue-gallery-sync";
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
  try {
    await synchronizeCatalogueAnchor(productId);
  } catch (error) {
    warnings.push(`Product anchor: ${safeMessage(error)}`);
  }
  const candidates = selected.filter(
    (variant) =>
      ["pending", "unlinked"].includes(variant.sync_state),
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
    } catch (error) {
      const message = safeMessage(error);
      warnings.push(`${candidate.label}: ${message}`);
      await pool.query(
        "UPDATE catalogue_variants SET sync_error=$2,sync_state=CASE WHEN checkout_reference_id IS NULL AND EXISTS(SELECT 1 FROM catalogue_provisioning r WHERE r.variant_id=$1 AND r.state IN ('pending','uncertain')) THEN 'uncertain' ELSE sync_state END WHERE id=$1",
        [candidate.id, message],
      );
    }
  }
  let galleryPending = false;
  try {
    const gallery = await synchronizeCatalogueGallery(productId);
    warnings.push(...gallery.warnings);
    galleryPending = gallery.pending;
  } catch (error) {
    warnings.push(safeMessage(error));
  }
  const current = await catalogueProduct(productId);
  const held = current.variants.filter(
    (variant) =>
      variant.order_review ||
      ["review", "uncertain"].includes(variant.sync_state),
  );
  if (held.length)
    warnings.push(
      `Variants need review before automatic synchronization can continue: ${held.map((variant) => variant.label).join(", ")}.`,
    );
  const remaining = galleryPending || current.anchor_state !== "complete" || current.variants.some(
    (variant) => ["pending", "unlinked"].includes(variant.sync_state),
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
