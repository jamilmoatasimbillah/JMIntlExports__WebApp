import { z } from "zod";

import { identifierSchema } from "@/shared/types/admin";

export const stockInputSchema = z.object({
  variantId: identifierSchema,
  quantity: z.coerce.number().int().min(1).max(10000),
});
export const availabilitySchema = z.object({
  variantId: z.string(),
  productId: z.string().nullable(),
  state: z.enum([
    "in_stock",
    "out_of_stock",
    "insufficient_stock",
    "awaiting_confirmation",
    "untracked",
    "unavailable",
    "unknown",
  ]),
  requestedQuantity: z.number().int(),
  canOrder: z.boolean(),
  checkedAt: z.string().nullable(),
  stale: z.boolean(),
});
export type Availability = z.infer<typeof availabilitySchema>;
export type StockInput = z.infer<typeof stockInputSchema>;
export type StockObservation = {
  productId: string;
  variantId: string;
  manageInventory: boolean;
  quantity: number | null;
  available: boolean;
};
