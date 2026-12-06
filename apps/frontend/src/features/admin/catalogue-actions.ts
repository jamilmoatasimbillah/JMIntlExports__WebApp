"use server";

import { z } from "zod";

import { assertSameOrigin, requireAdmin } from "@/shared/auth/session";
import { getMysqlPool } from "@/shared/database/mysql";
import {
  createCatalogueWithSku,
  catalogueProduct,
  saveCatalogueProduct,
  saveCatalogueSku,
  adjustCatalogueStock,
  catalogueMovements,
  assignCatalogueCategories,
  saveCatalogueImage,
  manageCatalogueImage,
} from "@/shared/database/catalogue";
import { getAdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import {
  linkCatalogueVariant,
  createCatalogueRemoteSku,
  syncCatalogueVariant,
  withCatalogueStoreLock,
  pollCatalogueOrders,
  reviewCatalogueVariant,
} from "@/shared/services/catalogue-sync";
import { automateSavedCatalogue } from "@/shared/services/catalogue-automation";
import { synchronizeCatalogueAnchor } from "@/shared/services/catalogue-anchor";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { validateImage } from "@/shared/utils/product-image";
import { AdminError } from "@/shared/utils/admin-error";
import { identifierSchema, type ActionResult } from "@/shared/types/admin";

async function result<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof AdminError
          ? error.message
          : (error as { code?: string }).code === "ER_DUP_ENTRY"
            ? "That SKU or Hostinger mapping is already in use."
            : error instanceof z.ZodError
              ? "Check the entered values."
              : "The operation could not be confirmed. Reload and review its status before retrying.",
    };
  }
}
async function writeAccess() {
  await assertSameOrigin();
  return requireAdmin();
}

export async function localProductAction(id: string) {
  return result(async () => {
    await requireAdmin();
    return catalogueProduct(z.uuid().parse(id));
  });
}
export async function saveLocalProductAction(
  id: string,
  expected: string | null,
  input: unknown,
) {
  return result(async () => {
    await writeAccess();
    const saved = await saveCatalogueProduct(
      z.uuid().parse(id),
      expected ? z.uuid().parse(expected) : null,
      input,
    );
    return automateSavedCatalogue(saved);
  });
}
export async function saveLocalSkuAction(
  productId: string,
  id: string,
  expected: string | null,
  input: unknown,
) {
  return result(async () => {
    await writeAccess();
    const saved = await saveCatalogueSku(
      z.uuid().parse(productId),
      z.uuid().parse(id),
      expected ? z.uuid().parse(expected) : null,
      input,
    );
    return automateSavedCatalogue(saved, id);
  });
}
export async function adjustLocalStockAction(
  id: string,
  expected: string,
  input: unknown,
) {
  return result(async () => {
    const admin = await writeAccess();
    const saved = await adjustCatalogueStock(
      z.uuid().parse(id),
      z.uuid().parse(expected),
      input,
      admin.id,
    );
    return automateSavedCatalogue(saved, id);
  });
}
export async function localMovementsAction(id: string) {
  return result(async () => {
    await requireAdmin();
    return catalogueMovements(z.uuid().parse(id));
  });
}
export async function localCategoriesAction(id: string, ids: string[]) {
  return result(async () => {
    await writeAccess();
    return assignCatalogueCategories(
      z.uuid().parse(id),
      z.array(z.uuid()).max(1000).parse(ids),
    );
  });
}
export async function localImageAction(id: string, form: FormData) {
  return result(async () => {
    await writeAccess();
    z.uuid().parse(id);
    const file = form.get("picture");
    if (!(file instanceof File)) throw new AdminError("Choose an image.");
    const image = await validateImage(file);
    return automateSavedCatalogue(
      await saveCatalogueImage(id, image.bytes, image.type),
    );
  });
}
export async function localManageImageAction(
  id: string,
  imageId: string,
  operation: "main" | "remove",
) {
  return result(async () => {
    await writeAccess();
    const saved = await manageCatalogueImage(
      z.uuid().parse(id),
      z.uuid().parse(imageId),
      z.enum(["main", "remove"]).parse(operation),
    );
    return automateSavedCatalogue(saved);
  });
}
export async function continueCatalogueAutomationAction(
  id: string,
  variantId?: string,
) {
  return result(async () => {
    await writeAccess();
    const product = await catalogueProduct(z.uuid().parse(id));
    const target =
      variantId === undefined ? undefined : z.uuid().parse(variantId);
    if (target && !product.variants.some((variant) => variant.id === target))
      throw new AdminError("Variant does not belong to this product.");
    return automateSavedCatalogue(product, target);
  });
}

export async function linkLocalSkuAction(
  id: string,
  expected: string,
  productId: string,
) {
  return result(async () => {
    const admin = await writeAccess();
    return linkCatalogueVariant(
      z.uuid().parse(id),
      z.uuid().parse(expected),
      identifierSchema.parse(productId),
      admin.id,
    );
  });
}
export async function provisionLocalSkuAction(id: string, expected: string) {
  return result(async () => {
    await writeAccess();
    return createCatalogueRemoteSku(
      z.uuid().parse(id),
      z.uuid().parse(expected),
    );
  });
}
export async function syncLocalSkuAction(id: string, expected: string) {
  return result(async () => {
    await writeAccess();
    return syncCatalogueVariant(z.uuid().parse(id), z.uuid().parse(expected));
  });
}
export async function reviewLocalSkuAction(
  id: string,
  expected: string,
  reason: string,
) {
  return result(async () => {
    const admin = await writeAccess();
    return reviewCatalogueVariant(
      z.uuid().parse(id),
      z.uuid().parse(expected),
      z.string().trim().min(1).max(500).parse(reason),
      admin.id,
    );
  });
}
export async function reconcileLocalOrdersAction() {
  return result(async () => {
    await writeAccess();
    await withCatalogueStoreLock(pollCatalogueOrders);
  });
}
export async function adoptHostingerProductAction(
  id: string,
  currency: string,
) {
  return result(async () => {
    const admin = await writeAccess();
    const remote = await getAdminCatalogueApi().product(
      identifierSchema.parse(id),
    );
    if ((await getMysqlPool().query(
      "SELECT 1 FROM catalogue_anchors WHERE store_id=$1 AND hostinger_product_id=$2",
      [process.env.HOSTINGER_STORE_ID, remote.id],
    )).rowCount)
      throw new AdminError("This is a product anchor. Manage it through its local catalogue product.");
    if (remote.type !== "physical" || remote.variants.length !== 1)
      throw new AdminError(
        "Adopt a physical product with one tracked SKU. Multiple provider variants require an explicit migration plan.",
      );
    const variant = remote.variants[0];
    const code = z
      .string()
      .regex(/^[A-Z]{3}$/)
      .parse(currency);
    const price = variant.prices.find(
      (item) => item.currency_code.toUpperCase() === code,
    );
    if (!price || (price.sale_amount ?? price.amount) <= 0)
      throw new AdminError(
        "This item needs a positive price in the chosen currency.",
      );
    const mapped = (
      await getMysqlPool().query<{ product_id: string }>(
        "SELECT product_id FROM catalogue_variants WHERE store_id=$1 AND hostinger_product_id=$2",
        [process.env.HOSTINGER_STORE_ID, remote.id],
      )
    ).rows[0];
    if (mapped) return catalogueProduct(mapped.product_id);
    const local = await createCatalogueWithSku(
      {
        name: remote.title,
        description: remote.description ?? "",
        currency: code,
        status: "draft",
      },
      {
        sku: variant.sku || variant.id,
        label: variant.title || "Default",
        price: displayUnits(price.sale_amount ?? price.amount, code),
        active: true,
      },
    );
    try {
      const linked = await linkCatalogueVariant(
        local.variants[0].id,
        local.variants[0].revision,
        remote.id,
        admin.id,
      );
      try {
        // Adoption preserves the remote SKU baseline; only provision its new anchor.
        await synchronizeCatalogueAnchor(linked.id);
      } catch (error) {
        await getMysqlPool().query(
          "UPDATE catalogue_products SET automation_state='review',automation_error=$2 WHERE id=$1",
          [linked.id, error instanceof AdminError ? error.message : "The catalogue was adopted, but its product anchor needs synchronization. Local changes are saved."],
        );
      }
      return catalogueProduct(linked.id);
    } catch (error) {
      throw new AdminError(
        `Local catalogue draft ${local.id} was saved, but linking needs review. Open it before retrying adoption. ${error instanceof AdminError ? error.message : "Hostinger could not confirm the link."}`,
      );
    }
  });
}

export async function hostingerItemsAction(input: unknown) {
  return result(async () => {
    await requireAdmin();
    const values = z
      .object({
        page: z.number().int().min(1).max(10000),
        q: z.string().max(200),
      })
      .parse(input);
    const response = await getAdminCatalogueApi().list(values.page, values.q);
    const anchors = (await getMysqlPool().query<{
      product_id: string;
      hostinger_product_id: string;
    }>(
      "SELECT product_id,hostinger_product_id FROM catalogue_anchors WHERE store_id=$1 AND hostinger_product_id IS NOT NULL",
      [process.env.HOSTINGER_STORE_ID],
    )).rows;
    return {
      ...response,
      data: response.data.map((product) => ({
        ...product,
        anchorProductId: anchors.find((anchor) => anchor.hostinger_product_id === product.id)?.product_id,
      })),
    };
  });
}
