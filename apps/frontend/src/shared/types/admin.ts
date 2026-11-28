import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(256),
});
export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a category name.").max(100),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      "Use lowercase words separated by hyphens.",
    ),
});
export const productInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(10000),
  status: z.enum(["draft", "published", "archived"]),
});
export const createProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(10000),
  price: z.string().min(1),
  requestId: z.uuid(),
});
export const identifierSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
export const priceEditSchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  amount: z.string(),
  sale: z.string(),
});
export const variantInputSchema = z.object({
  id: identifierSchema,
  inventoryQuantity: z
    .string()
    .regex(/^\d+$/, "Enter a nonnegative whole number."),
  manageInventory: z.boolean(),
  prices: z.array(priceEditSchema).min(1).max(100),
});
export const providerPriceSchema = z.object({
  amount: z.number().int().nonnegative().safe(),
  sale_amount: z.number().int().nonnegative().safe().nullable(),
  currency_code: z.string().regex(/^[a-zA-Z]{3}$/),
});
export const adminVariantSchema = z.object({
  id: identifierSchema,
  title: z.string().nullable(),
  sku: z.string().nullable(),
  prices: z.array(providerPriceSchema),
  inventory_quantity: z.number().int().nullable(),
  manage_inventory: z.boolean(),
});
export const adminProductSchema = z.object({
  id: identifierSchema,
  title: z.string(),
  type: z.string(),
  description: z.string().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]),
  thumbnail: z.string().nullable().optional(),
  variants: z.array(adminVariantSchema).optional(),
  media: z
    .array(
      z.object({
        url: z.string(),
        type: z.string(),
        is_thumbnail: z.boolean(),
      }),
    )
    .nullable()
    .optional(),
});
export type Category = {
  id: string;
  name: string;
  slug: string;
  product_ids: string[];
};
export type AdminProduct = z.infer<typeof adminProductSchema>;
export type AdminVariant = z.infer<typeof adminVariantSchema>;
export type LoginValues = z.input<typeof loginSchema>;
export type CategoryValues = z.infer<typeof categorySchema>;
export type ProductValues = z.infer<typeof productInputSchema>;
export type VariantValues = z.infer<typeof variantInputSchema>;
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; requiresReview?: boolean };
