"use server";

import { assertRemoteOwnership } from "@/shared/database/remote-environment";

import { createHash } from "node:crypto";
import { z } from "zod";

import {
  login,
  logout,
  requireAdmin,
  assertSameOrigin,
} from "@/shared/auth/session";
import { getAdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import { StorefrontApi } from "@/shared/api/storefront.api";
import { ApiConnectionError } from "@/shared/api/_base.api";
import { listCatalogueProducts } from "@/shared/database/catalogue";
import { getMysqlPool } from "@/shared/database/mysql";
import { readProductStock } from "@/shared/database/stock";
import { checkLegacyAvailability as checkAvailability } from "@/shared/services/stock-availability";
import {
  listCategories,
  saveCategory,
  deleteCategory,
  assignCategories,
} from "@/shared/database/categories";
import {
  createProductSchema,
  identifierSchema,
  productInputSchema,
  variantInputSchema,
  type ActionResult,
} from "@/shared/types/admin";
import {
  getDraft,
  saveDraft,
  saveDraftImage,
  setDraftPrimary,
  removeDraftPicture,
  listDraftSummaries,
} from "@/shared/database/drafts";
import { publishDraft } from "@/shared/database/publish-draft";
import { validateImage } from "@/shared/utils/product-image";
import { toMinorUnits, variantPayload } from "@/shared/utils/admin-catalogue";
import {
  AdminError,
  CreationUncertainError,
  ImageAttachUncertainError,
} from "@/shared/utils/admin-error";

function revision(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

async function result<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    const message =
      error instanceof AdminError
        ? error.message
        : error instanceof ApiConnectionError
          ? error.status === 429
            ? `Hostinger is busy. Wait ${error.retryAfter ?? 60} seconds, then retry.`
            : "Hostinger could not confirm the request. Reload before retrying a change."
          : error instanceof z.ZodError
            ? "Please check the entered values and reload if this product has changed."
            : "This operation could not be completed. Check configuration or try again later.";

    return {
      ok: false,
      error: message,
      requiresReview:
        error instanceof CreationUncertainError ||
        error instanceof ImageAttachUncertainError,
    };
  }
}

async function authorizeWrite() {
  await assertSameOrigin();

  return requireAdmin();
}

export async function loginAction(input: unknown) {
  return result(async () => {
    await login(input);
  });
}

export async function logoutAction() {
  return result(async () => {
    await logout();
  });
}

export async function categoriesAction() {
  return result(async () => {
    await requireAdmin();
    return listCategories();
  });
}

export async function saveCategoryAction(
  id: string | undefined,
  input: unknown,
) {
  return result(async () => {
    await authorizeWrite();
    await saveCategory(id ? z.uuid().parse(id) : undefined, input);

    return listCategories();
  });
}

export async function deleteCategoryAction(id: string) {
  return result(async () => {
    await authorizeWrite();
    await deleteCategory(z.uuid().parse(id));

    return listCategories();
  });
}

export async function productsAction(input: unknown) {
  return result(async () => {
    await requireAdmin();
    const values = z
      .object({
        page: z.number().int().min(1).max(10000),
        q: z.string().max(200),
        status: z.enum(["", "draft", "published", "archived"]),
      })
      .parse(input);

    return listCatalogueProducts(values.page, values.q, values.status);
  });
}

export async function draftsAction(input: unknown) {
  return result(async () => {
    await requireAdmin();
    const values = z
      .object({
        q: z.string().max(200),
        page: z.number().int().min(1).max(10000),
        state: z.enum(["all", "private", "review", "live"]),
      })
      .parse(input);
    return listDraftSummaries(values);
  });
}

export async function productAction(id: string) {
  return result(async () => {
    await requireAdmin();
    await assertRemoteOwnership(identifierSchema.parse(id));
    const product = await getAdminCatalogueApi().product(
      identifierSchema.parse(id),
    );

    const stock = await readProductStock(product.id).catch(() => []);
    return { product, revision: revision(product), stock };
  });
}

export async function createProductAction(input: unknown) {
  return result(async () => {
    await authorizeWrite();
    const values = createProductSchema.parse(input);
    const metadata = await new StorefrontApi(
      process.env.HOSTINGER_SALES_CHANNEL_ID ?? "",
    ).getCatalog(1);
    if (toMinorUnits(values.price, metadata.currencyCode) <= 0)
      throw new AdminError("The initial price must be greater than zero.");
    return saveDraft(values.requestId, null, {
      ...values,
      currency: metadata.currencyCode,
    });
  });
}

export async function draftAction(id: string) {
  return result(async () => {
    await requireAdmin();
    return getDraft(z.uuid().parse(id));
  });
}

export async function saveDraftAction(
  id: string,
  expected: string,
  input: unknown,
) {
  return result(async () => {
    await authorizeWrite();
    const draft = await getDraft(z.uuid().parse(id));
    const values = createProductSchema.parse(input);
    if (toMinorUnits(values.price, draft.currency) <= 0)
      throw new AdminError("The initial price must be greater than zero.");
    return saveDraft(id, z.uuid().parse(expected), {
      ...values,
      currency: draft.currency,
    });
  });
}

export async function uploadDraftImageAction(
  id: string,
  expected: string,
  form: FormData,
) {
  return result(async () => {
    await authorizeWrite();
    z.uuid().parse(id);
    z.uuid().parse(expected);
    const file = form.get("picture");
    if (!(file instanceof File))
      throw new AdminError("Choose a picture to upload.");
    const image = await validateImage(file);
    return saveDraftImage(id, expected, image.bytes, image.type);
  });
}

export async function manageDraftPictureAction(
  id: string,
  expected: string,
  imageId: string,
  operation: "primary" | "remove",
) {
  return result(async () => {
    await authorizeWrite();
    z.uuid().parse(id);
    z.uuid().parse(expected);
    z.uuid().parse(imageId);
    return z.enum(["primary", "remove"]).parse(operation) === "primary"
      ? setDraftPrimary(id, expected, imageId)
      : removeDraftPicture(id, expected, imageId);
  });
}

export async function publishDraftAction(id: string, expected: string) {
  return result(async () => {
    const admin = await authorizeWrite();
    return publishDraft(
      getMysqlPool(),
      getAdminCatalogueApi(),
      z.uuid().parse(id),
      z.uuid().parse(expected),
      admin.id,
    );
  });
}

export async function uploadProductImageAction(id: string, form: FormData) {
  return result(async () => {
    await authorizeWrite();
    const api = getAdminCatalogueApi();
    await assertRemoteOwnership(identifierSchema.parse(id));
    const product = await api.product(id);
    if (product.type !== "physical")
      throw new AdminError(
        "Pictures for this product type must be managed in Hostinger Store Manager.",
      );
    const file = form.get("picture");
    if (!(file instanceof File))
      throw new AdminError("Choose a picture to upload.");
    await validateImage(file);
    const primary = form.get("primary");
    if (primary !== "true" && primary !== "false")
      throw new AdminError("Choose whether this is the main picture.");
    await api.uploadImage(id, file, primary === "true");
    try {
      const refreshed = await api.product(id);
      return { product: refreshed, revision: revision(refreshed) };
    } catch {
      throw new ImageAttachUncertainError(
        "Picture attachment succeeded but its gallery could not be reloaded. Reload and review pictures before another upload.",
      );
    }
  });
}

export async function updateProductAction(
  id: string,
  expected: string,
  input: unknown,
  replaceDescription: boolean,
) {
  return result(async () => {
    await authorizeWrite();
    const values = productInputSchema.parse(input);
    const api = getAdminCatalogueApi();
    await assertRemoteOwnership(identifierSchema.parse(id));
    const current = await api.product(id);

    if (revision(current) !== expected)
      throw new AdminError(
        "Product changed since opening. Reload before saving.",
      );
    if (current.type !== "physical")
      throw new AdminError(
        "This product type must be edited in Hostinger Store Manager.",
      );

    await api.update(id, {
      name: values.name,
      status: values.status,
      ...(replaceDescription === true
        ? { description: values.description }
        : {}),
    });
    const product = await api.product(id);

    return { product, revision: revision(product) };
  });
}

export async function updateVariantAction(
  id: string,
  expected: string,
  input: unknown,
) {
  return result(async () => {
    await authorizeWrite();
    const values = variantInputSchema.parse(input);
    const api = getAdminCatalogueApi();
    await assertRemoteOwnership(identifierSchema.parse(id));
    const current = await api.product(id);

    if (revision(current) !== expected)
      throw new AdminError(
        "Product or stock changed since opening. Reload before saving.",
      );
    if (current.type !== "physical")
      throw new AdminError(
        "This product type must be edited in Hostinger Store Manager.",
      );
    const variant = current.variants.find(
      (variant) => variant.id === values.id,
    );

    if (!variant)
      throw new AdminError("Variant no longer exists. Reload the product.");

    if (
      (
        await getMysqlPool().query(
          "SELECT 1 FROM catalogue_variants WHERE store_id=$1 AND checkout_reference_id=$2",
          [process.env.HOSTINGER_STORE_ID, values.id],
        )
      ).rowCount
    )
      throw new AdminError(
        "Manage this mapped SKU through its local catalogue inventory and synchronization controls.",
      );
    await api.updateVariant(id, variantPayload(values, variant));
    const product = await api.product(id);
    let stockWarning = "";
    try {
      await checkAvailability({ variantId: values.id, quantity: 1 });
    } catch {
      stockWarning =
        "Variant saved in Hostinger. Local availability could not be refreshed; reload and retry the availability check without repeating the save.";
    }
    const stock = await readProductStock(id).catch(() => []);

    return { product, revision: revision(product), stock, stockWarning };
  });
}

export async function assignCategoriesAction(id: string, ids: string[]) {
  return result(async () => {
    await authorizeWrite();
    await assertRemoteOwnership(identifierSchema.parse(id));
    await getAdminCatalogueApi().product(id);
    const values = z.array(z.uuid()).max(1000).parse(ids);
    await assignCategories(id, [...new Set(values)]);

    return listCategories();
  });
}
