import { z } from "zod";

export const currencySchema = z.object({
  code: z.string().regex(/^[a-zA-Z]{3}$/),
  decimal_digits: z.number().int().min(0).max(6),
});

export const priceSchema = z.object({
  amount: z.number().int().nonnegative(),
  sale_amount: z.number().int().nonnegative().nullable(),
  currency_code: z.string(),
  currency: currencySchema,
});

export const variantSchema = z.object({
  id: z.string().min(1),
  product_id: z.string().min(1),
  title: z.string(),
  is_available: z.boolean(),
  manage_inventory: z.boolean(),
  inventory_quantity: z.number().int().nullable(),
  max_order_quantity: z.number().int().min(1).max(10000).optional(),
  prices: z.array(priceSchema),
});

export const productSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  subtitle: z.string().nullable(),
  thumbnail: z.string().nullable(),
  images: z
    .array(
      z
        .object({
          url: z.string(),
          order: z.number().nullable().optional(),
          type: z.string().nullable().optional(),
        })
        .catch({ url: "" }),
    )
    .nullable()
    .optional()
    .catch([]),
  type: z.object({ value: z.string() }),
  is_available: z.boolean(),
  purchasable: z.boolean(),
  custom_fields: z.array(z.object({ is_required: z.boolean() })),
});

export type StorefrontPrice = z.infer<typeof priceSchema>;
export type StorefrontVariant = z.infer<typeof variantSchema>;
export type StorefrontProduct = z.infer<typeof productSchema> & {
  variants: StorefrontVariant[];
};

export interface Catalog {
  products: StorefrontProduct[];
  count: number;
  page: number;
  pageSize: number;
  currencyCode: string;
  testMode: boolean;
  paymentsAvailable: boolean;
}

export const quickCheckoutSchema = z.object({
  variantId: z.string().min(1, "Choose a product option."),
  quantity: z
    .number()
    .int("Enter a whole number.")
    .min(1, "Choose at least one.")
    .max(10000, "Choose 10,000 or fewer."),
});

export type QuickCheckoutValues = z.infer<typeof quickCheckoutSchema>;
