import { z } from "zod";

import { BaseApi } from "@/shared/api/_base.api";
import {
  productSchema,
  quickCheckoutSchema,
  variantSchema,
  type Catalog,
  type QuickCheckoutValues,
} from "@/shared/types/storefront";

const pagination = {
  count: z.number().int().nonnegative(),
  offset: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
};
const productsSchema = z.object({
  data: z.array(productSchema),
  ...pagination,
});
const variantsSchema = z.object({
  data: z.array(variantSchema),
  ...pagination,
});
const metadataSchema = z.object({
  store: z.object({
    default_currency_code: z.string(),
    has_payment_methods: z.boolean(),
    is_test_payment_enabled: z.boolean(),
  }),
});
const checkoutResponseSchema = z.object({
  url: z.url().refine((value) => {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname === "checkout.hostinger.com" &&
      !url.username &&
      !url.password &&
      !url.port
    );
  }, "Unexpected checkout destination."),
});

export class StorefrontApi extends BaseApi {
  private readonly channelPath: string;

  constructor(private readonly channelId: string) {
    super("https://api-ecommerce.hostinger.com/v2");

    if (!/^scha_[a-zA-Z0-9]+$/.test(channelId)) {
      throw new Error("A valid Hostinger sales channel ID is required.");
    }

    this.channelPath = `/channels/${channelId}`;
  }

  async getCatalog(
    page = 1,
    selection?: z.infer<typeof productSchema>[],
  ): Promise<Catalog> {
    const pageSize = 12;
    const offset = (page - 1) * pageSize;
    const [products, metadata] = await Promise.all([
      selection
        ? Promise.resolve({
            data: selection.slice(offset, offset + pageSize),
            count: selection.length,
          })
        : this.get(`${this.channelPath}/products`, {
            offset,
            limit: pageSize,
          }).then((data) => productsSchema.parse(data)),
      this.get(`/store/${this.channelId}/metadata`).then((data) =>
        metadataSchema.parse(data),
      ),
    ]);
    const variants: z.infer<typeof variantSchema>[] = [];

    if (products.data.length) {
      for (let variantOffset = 0; variantOffset < 10000; variantOffset += 100) {
        const result = variantsSchema.parse(
          await this.get(`${this.channelPath}/variants`, {
            product_ids: products.data.map((product) => product.id).join(","),
            offset: variantOffset,
            limit: 100,
          }),
        );
        variants.push(...result.data);

        if (variantOffset + result.data.length >= result.count) break;
        if (!result.data.length || variantOffset === 9900)
          throw new Error("Could not load all product options.");
      }
    }

    return {
      products: products.data.map((product) => ({
        ...product,
        variants: variants.filter(
          (variant) => variant.product_id === product.id,
        ),
      })),
      count: products.count,
      page,
      pageSize,
      currencyCode: metadata.store.default_currency_code,
      testMode: metadata.store.is_test_payment_enabled,
      paymentsAvailable: metadata.store.has_payment_methods,
    };
  }

  async verifyConnection(): Promise<void> {
    metadataSchema.parse(await this.get(`/store/${this.channelId}/metadata`));
  }

  async checkoutContext(variantId: string) {
    let variant: z.infer<typeof variantSchema> | undefined;
    let complete = false;

    // Use the existing documented list contract, not an assumed variant-ID filter.
    for (let offset = 0; offset < 10000; offset += 100) {
      const response = variantsSchema.parse(
        await this.get(`${this.channelPath}/variants`, { offset, limit: 100 }),
      );
      variant = response.data.find((item) => item.id === variantId);
      complete = offset + response.data.length >= response.count;
      if (variant || complete) break;
      if (!response.data.length)
        throw new Error("Incomplete public variant list.");
    }
    if (!variant) {
      if (!complete)
        throw new Error("Public variant lookup exceeded its safe limit.");
      return null;
    }

    const product = (await this.getPublicProducts()).find(
      (item) => item.id === variant.product_id,
    );
    if (!product) return null;

    const metadata = metadataSchema.parse(
      await this.get(`/store/${this.channelId}/metadata`),
    );

    return { product, variant, metadata: metadata.store };
  }

  async getPublicProducts() {
    const products: z.infer<typeof productSchema>[] = [];

    for (let offset = 0; offset < 20000; offset += 100) {
      const response = productsSchema.parse(
        await this.get(`${this.channelPath}/products`, { offset, limit: 100 }),
      );
      products.push(...response.data);

      if (offset + response.data.length >= response.count) return products;
      if (!response.data.length) break;
    }

    throw new Error("Public category index could not be loaded completely.");
  }

  async quickCheckout(
    values: QuickCheckoutValues,
    returnOrigin: string,
  ): Promise<string> {
    const input = quickCheckoutSchema.parse(values);
    return this.cartCheckout([input], returnOrigin);
  }

  async cartCheckout(
    values: QuickCheckoutValues[],
    returnOrigin: string,
  ): Promise<string> {
    const items = z.array(quickCheckoutSchema).min(1).max(20).parse(values);
    const origin = new URL(returnOrigin);

    if (origin.protocol !== "https:" || origin.username || origin.password) {
      throw new Error("An HTTPS storefront return address is required.");
    }

    const response = checkoutResponseSchema.parse(
      await this.post(`${this.channelPath}/checkout`, {
        items: items.map((item) => ({
          variant_id: item.variantId,
          quantity: item.quantity,
        })),
        success_url: `${origin.origin}/checkout/success`,
        cancel_url: `${origin.origin}/checkout/cancel`,
        locale: "en",
      }),
    );

    return response.url;
  }
}
