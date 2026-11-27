"use server";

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
import { getPostgresPool } from "@/shared/database/postgres";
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
import { toMinorUnits, variantPayload } from "@/shared/utils/admin-catalogue";
import { AdminError, CreationUncertainError } from "@/shared/utils/admin-error";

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
      requiresReview: error instanceof CreationUncertainError,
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

    return getAdminCatalogueApi().list(values.page, values.q, values.status);
  });
}

export async function productAction(id: string) {
  return result(async () => {
    await requireAdmin();
    const product = await getAdminCatalogueApi().product(
      identifierSchema.parse(id),
    );

    return { product, revision: revision(product) };
  });
}

export async function createProductAction(input: unknown) {
  return result(async () => {
    const admin = await authorizeWrite();
    const values = createProductSchema.parse(input);
    const pool = getPostgresPool();
    const existing = await pool.query<{
      state: string;
      product_id: string | null;
      account_id: string;
    }>(
      "SELECT state,product_id,account_id FROM admin_product_creations WHERE request_id=$1",
      [values.requestId],
    );

    if (existing.rows.length) {
      const receipt = existing.rows[0];

      if (
        receipt.account_id === admin.id &&
        receipt.state === "complete" &&
        receipt.product_id
      )
        return receipt.product_id;
      throw new CreationUncertainError(
        "Creation may already have reached Hostinger. Check the product list before attempting a new creation.",
      );
    }

    const metadata = await new StorefrontApi(
      process.env.HOSTINGER_SALES_CHANNEL_ID ?? "",
    ).getCatalog(1);
    const amount = toMinorUnits(values.price, metadata.currencyCode);

    if (amount <= 0)
      throw new AdminError("The initial price must be greater than zero.");

    const claimed = await pool.query(
      "INSERT INTO admin_product_creations(request_id,account_id,state) VALUES($1,$2,'pending') ON CONFLICT DO NOTHING",
      [values.requestId, admin.id],
    );

    if (!claimed.rowCount)
      throw new CreationUncertainError(
        "This creation is already being processed. Reload the product list.",
      );

    try {
      const id = await getAdminCatalogueApi().create({
        name: values.name,
        description: values.description,
        price: amount,
        currency: metadata.currencyCode,
      });
      await pool.query(
        "UPDATE admin_product_creations SET state='complete',product_id=$1 WHERE request_id=$2",
        [id, values.requestId],
      );

      return id;
    } catch {
      await pool.query(
        "UPDATE admin_product_creations SET state='uncertain' WHERE request_id=$1",
        [values.requestId],
      );
      throw new CreationUncertainError(
        "Creation could not be confirmed. Check Hostinger and the product list before creating again.",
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
    const current = await api.product(identifierSchema.parse(id));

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
    const current = await api.product(identifierSchema.parse(id));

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

    await api.updateVariant(id, variantPayload(values, variant));
    const product = await api.product(id);

    return { product, revision: revision(product) };
  });
}

export async function assignCategoriesAction(id: string, ids: string[]) {
  return result(async () => {
    await authorizeWrite();
    await getAdminCatalogueApi().product(identifierSchema.parse(id));
    const values = z.array(z.uuid()).max(1000).parse(ids);
    await assignCategories(id, [...new Set(values)]);

    return listCategories();
  });
}
