import { z } from "zod";

import { priceSchema } from "@/shared/types/storefront";

export const maxCartLines = 20;
export const cartItemSchema = z.object({
  variantId: z.uuid(),
  quantity: z.number().int().min(1).max(10000),
});
export const cartItemsSchema = z.array(cartItemSchema).max(maxCartLines);
export const cartReviewInputSchema = z.object({
  items: cartItemsSchema,
  checkAvailability: z.boolean().default(false),
});
export const cartCheckoutSchema = z.object({
  items: z
    .array(
      cartItemSchema.extend({
        amount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
        currency: z
          .string()
          .regex(/^[A-Za-z]{3}$/)
          .transform((value) => value.toUpperCase()),
      }),
    )
    .min(1)
    .max(maxCartLines),
});
export const cartLineSchema = cartItemSchema.extend({
  productId: z.string().nullable(),
  title: z.string(),
  variantTitle: z.string(),
  image: z.string().nullable(),
  price: priceSchema.nullable(),
  available: z.boolean(),
  message: z.string(),
});
export const cartReviewSchema = z.object({
  lines: z.array(cartLineSchema),
  canCheckout: z.boolean(),
  checked: z.boolean(),
});
export type CartItem = z.infer<typeof cartItemSchema>;
export type CartLine = z.infer<typeof cartLineSchema>;
export type CartReview = z.infer<typeof cartReviewSchema>;
export type CartCheckout = z.infer<typeof cartCheckoutSchema>;
