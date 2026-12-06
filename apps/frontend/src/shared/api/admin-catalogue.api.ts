import "server-only";

import { isTestApp, assertEnvironment } from "@/shared/config/app-environment";
import { environmentName, environmentSku, hasTestName, hasTestSku, maxSkuLength } from "@/shared/utils/app-environment";

import {
  AdminError,
  ImageAttachUncertainError,
} from "@/shared/utils/admin-error";

import { z } from "zod";

import {
  ImageUploadApi,
  imageUploadGrantSchema,
} from "@/shared/api/image-upload.api";
import { BaseApi } from "@/shared/api/_base.api";
import {
  adminProductSchema,
  adminVariantSchema,
  identifierSchema,
} from "@/shared/types/admin";

const listSchema = z.object({
  data: z.array(adminProductSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    per_page: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }),
});
const variantListSchema = z.object({
  data: z.array(adminVariantSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    per_page: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }),
});

const variantUpdateSchema = z.object({
  variant_id: identifierSchema,
  title: z.string().max(200).optional(),
  sku: z.string().max(maxSkuLength).optional(),
  inventory_quantity: z.number().int().min(0).max(2147483647).optional(),
  manage_inventory: z.boolean().optional(),
  prices: z
    .array(
      z
        .object({
          currency: z
            .string()
            .regex(/^[a-zA-Z]{3}$/)
            .transform((value) => value.toLowerCase()),
          amount: z.number().int().nonnegative().safe(),
          sale_amount: z
            .number()
            .int()
            .nonnegative()
            .safe()
            .nullable()
            .optional(),
        })
        .refine(
          (value) =>
            value.sale_amount == null || value.sale_amount < value.amount,
        )
        .transform(({ sale_amount, ...price }) =>
          sale_amount == null ? price : { ...price, sale_amount },
        ),
    )
    .min(1)
    .max(100)
    .optional(),
});

export class AdminCatalogueApi extends BaseApi {
  private readonly path: string;

  constructor(token: string, storeId: string) {
    super("https://developers.hostinger.com/api/ecommerce/v1", token);
    this.path = `/stores/${identifierSchema.parse(storeId)}`;
  }

  async list(page = 1, q = "", status = "") {
    // Provider has no application-environment filter. Filter a complete bounded
    // response before pagination so counts and pages never leak the other scope.
    const data: z.infer<typeof adminProductSchema>[] = [];
    for (let remotePage = 1; remotePage <= 200; remotePage++) {
      const response = listSchema.parse(await this.get(`${this.path}/products`, {
        page: remotePage, q, "include[0]": "variants",
        ...(status ? { "status[0]": status } : {}),
      }));
      data.push(...response.data.filter((item) => remoteIsTest(item) === isTestApp()));
      if (remotePage * response.meta.per_page >= response.meta.total) {
        const current = Math.min(page, Math.max(1, Math.ceil(data.length / 25)));
        return { data: data.slice((current - 1) * 25, current * 25), meta: { total: data.length, per_page: 25, current_page: current } };
      }
      if (!response.data.length) break;
    }
    throw new AdminError("The shared store catalogue exceeds the safe listing limit.");
  }

  async product(id: string) {
    const result = listSchema.parse(
      await this.get(`${this.path}/products`, {
        "product_ids[0]": identifierSchema.parse(id),
        "include[1]": "media",
        "include[0]": "variants",
      }),
    );
    const product = result.data.find((item) => item.id === id);

    if (!product)
      throw new AdminError("Product no longer exists. Reload the list.");

    const variants: z.infer<typeof adminVariantSchema>[] = [];

    for (let page = 1; page <= 200; page += 1) {
      const response = variantListSchema.parse(
        await this.get(`${this.path}/products/${id}/variants`, { page }),
      );
      variants.push(...response.data);

      if (page * response.meta.per_page >= response.meta.total) {
        const complete = { ...product, variants };
        assertEnvironment(remoteIsTest(complete));
        return complete;
      }
      if (!response.data.length) break;
    }

    throw new AdminError("This product has too many options to edit here.");
  }

  async create(input: {
    name: string;
    description: string;
    price: number;
    currency: string;
  }) {
    // The provider rejects an explicitly empty description on physical creation.
    // Leave its optional description unset when the local product has no text.
    const { description, ...values } = input;
    values.name = environmentName(values.name, isTestApp());
    const payload = description.trim() ? { ...values, description } : values;
    const result = z
      .object({ product: z.object({ id: identifierSchema }) })
      .parse(await this.post(`${this.path}/products/physical`, payload));

    return result.product.id;
  }

  async update(
    id: string,
    values: { name: string; description?: string; status: string },
  ) {
    // Empty/null description updates are rejected by the provider. An unset
    // optional description preserves the existing remote text.
    await this.product(id);
    const { description, ...fields } = values;
    fields.name = environmentName(fields.name, isTestApp());
    const payload = description?.trim() ? { ...fields, description } : fields;
    await this.patch(
      `${this.path}/products/${identifierSchema.parse(id)}`,
      payload,
    );
  }

  async uploadImage(id: string, file: File, primary: boolean) {
    await this.product(id);
    const path = `${this.path}/products/${identifierSchema.parse(id)}/images`;
    const grant = imageUploadGrantSchema.parse(
      await this.post(`${path}/upload-url`, {}),
    );

    if (file.size > grant.max_bytes)
      throw new AdminError("Picture exceeds Hostinger's current upload limit.");
    await new ImageUploadApi().upload(grant, file);
    try {
      await this.post(path, {
        object_name: grant.object_name,
        is_thumbnail: primary,
      });
    } catch {
      throw new ImageAttachUncertainError(
        "Picture attachment could not be confirmed. Reload the product and check its pictures before uploading again.",
      );
    }
  }

  async updateVariant(id: string, variant: unknown) {
    const product = await this.product(id);
    const values = variantUpdateSchema.parse(variant);
    if (!product.variants.some((item) => item.id === values.variant_id)) throw new AdminError("Variant belongs to another product.");
    if (values.sku !== undefined) values.sku = environmentSku(values.sku, isTestApp());
    if (values.title !== undefined) values.title = environmentName(values.title, isTestApp());
    await this.patch(
      `${this.path}/products/${identifierSchema.parse(id)}/variants/batch`,
      { variants: [values] },
    );
  }
}

export function getAdminCatalogueApi() {
  const token = process.env.HOSTINGER_API_TOKEN?.trim();
  const storeId = process.env.HOSTINGER_STORE_ID?.trim();

  if (!token || !storeId)
    throw new AdminError("Hostinger management configuration is missing.");

  return new AdminCatalogueApi(token, storeId);
}

function remoteIsTest(product: { title: string; variants?: {sku: string | null}[] }) {
  return hasTestName(product.title) || !!product.variants?.some((item) => hasTestSku(item.sku ?? ""));
}
