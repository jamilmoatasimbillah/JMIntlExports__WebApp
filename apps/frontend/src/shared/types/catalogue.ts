import { z } from "zod";
import { maxSkuLength } from "@/shared/utils/app-environment";

export const catalogueInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(10000),
  currency: z.string().regex(/^[A-Z]{3}$/),
  status: z.enum(["draft", "published", "archived"]),
});
export const skuInputSchema = z.object({
  sku: z.string().trim().min(1).max(maxSkuLength),
  label: z.string().trim().min(1).max(150),
  price: z.string().min(1),
  active: z.boolean(),
});
export const adjustmentSchema = z.object({
  delta: z
    .number()
    .int()
    .min(-2147483647)
    .max(2147483647)
    .refine((n) => n !== 0),
  reason: z.string().trim().min(1).max(500),
  requestId: z.uuid(),
});
export type CatalogueInput = z.infer<typeof catalogueInputSchema>;
export type SkuInput = z.infer<typeof skuInputSchema>;
export type CatalogueVariant = {
  id: string;
  product_id: string;
  is_test: boolean;
  sku: string;
  label: string;
  price_minor: number;
  active: boolean;
  on_hand: number;
  revision: string;
  store_id: string | null;
  hostinger_product_id: string | null;
  created_product_id?: string | null;
  creation_state?: "pending" | "complete" | "uncertain" | null;
  creation_store_id?: string | null;
  checkout_reference_id: string | null;
  remote_quantity: number | null;
  checkout_policy: "stock_required" | "admin_confirmation";
  remote_manages_inventory: boolean | null;
  checkout_checked_revision: string | null;
  sync_state: "unlinked" | "pending" | "synced" | "review" | "uncertain";
  sync_error: string | null;
  order_review: boolean;
  checked_at: string | null;
};
export type CatalogueProduct = CatalogueInput & {
  is_test: boolean;
  id: string;
  revision: string;
  hostinger_store_id: string | null;
  hostingerCatalogId: string;
  anchor_product_id?: string | null;
  anchor_store_id?: string | null;
  anchor_state?: "pending" | "complete" | "uncertain" | null;
  automation_version: string;
  automation_state: "pending" | "partial" | "review";
  automation_error: string | null;
  category_sync_state: "pending" | "unsupported" | "synced" | "review";
  variants: CatalogueVariant[];
  images: { id: string; is_primary: boolean; url: string }[];
  categoryIds: string[];
};
export type InventoryMovement = {
  id: string;
  delta: number;
  balance_after: number;
  reason: string;
  reference: string;
  created_at: string;
};
