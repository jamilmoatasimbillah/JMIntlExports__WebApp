import "server-only";

import { z } from "zod";
import { BaseApi } from "@/shared/api/_base.api";
import { identifierSchema } from "@/shared/types/admin";

const addressSchema = z.object({
  name: z.string().max(500).nullable().optional(),
  company: z.string().max(500).nullable().optional(),
  address_1: z.string().max(1000).nullable().optional(),
  address_2: z.string().max(1000).nullable().optional(),
  city: z.string().max(500).nullable().optional(),
  province_code: z.string().max(100).nullable().optional(),
  postal_code: z.string().max(100).nullable().optional(),
  country_code: z.string().max(10).nullable().optional(),
  phone: z.string().max(100).nullable().optional(),
});

// The SDK uses camelCase properties for the API's snake_case JSON fields.
export const providerOrderSchema = z.object({
  id: identifierSchema,
  status: z.string(),
  payment_status: z.string(),
  currency_code: z.string().regex(/^[a-zA-Z]{3}$/),
  display_id: z.number().int().nonnegative().safe().optional(),
  created_at: z.iso.datetime({ offset: true }).optional(),
  fulfillment_status: z.string().max(100).optional(),
  subtotal: z.number().int().nonnegative().safe().optional(),
  discount_total: z.number().int().nonnegative().safe().optional(),
  tax_total: z.number().int().nonnegative().safe().optional(),
  shipping_total: z.number().int().nonnegative().safe().optional(),
  customer_email: z.string().max(254).nullable().optional(),
  shipping_address: addressSchema.nullable().optional(),
  billing_address: addressSchema.nullable().optional(),
  fulfillments: z
    .array(
      z.object({
        id: identifierSchema,
        created_at: z.iso.datetime({ offset: true }).nullable().optional(),
        shipped_at: z.iso.datetime({ offset: true }).nullable().optional(),
        canceled_at: z.iso.datetime({ offset: true }).nullable().optional(),
      }),
    )
    .optional(),
  total: z.number().int().nonnegative().safe().optional(),
  paid_total: z.number().int().nonnegative().safe().optional(),
  refunded_total: z.number().int().nonnegative().safe(),
  items: z.array(
    z.object({
      id: identifierSchema,
      variant_id: z.string().nullable(),
      quantity: z.number().int().positive().max(2147483647),
      unit_price: z.number().int().nonnegative().safe(),
      returned_quantity: z.number().int().nonnegative(),
      title: z.string().max(1000).nullable().optional(),
      sku: z.string().max(200).nullable().optional(),
      fulfilled_quantity: z.number().int().nonnegative().optional(),
      total: z.number().int().nonnegative().safe().optional(),
    }),
  ),
});
export type ProviderOrder = z.infer<typeof providerOrderSchema>;

export class CommerceOrdersApi extends BaseApi {
  private path: string;
  constructor(token: string, storeId: string) {
    super("https://developers.hostinger.com/api/ecommerce/v1", token);
    this.path = `/stores/${identifierSchema.parse(storeId)}/orders`;
  }
  async one(id: string) {
    const order = z
      .object({ data: providerOrderSchema })
      .parse(await this.get(`${this.path}/${identifierSchema.parse(id)}`)).data;
    if (order.id !== id) throw new Error("Unexpected order response.");
    return order;
  }
  async all(): Promise<ProviderOrder[]> {
    const ids = new Set<string>();
    const cutoff = new Date().toISOString();
    let expected: number | null = null;
    for (let page = 1; page <= 20; page++) {
      const response = z
        .object({
          data: z.array(z.object({ id: identifierSchema })),
          meta: z.object({
            total: z.number().int().nonnegative(),
            per_page: z.number().int().positive(),
          }),
        })
        .parse(await this.get(this.path, { page, created_at_to: cutoff }));
      if (expected !== null && expected !== response.meta.total)
        throw new Error("Order list changed during reconciliation.");
      expected = response.meta.total;
      for (const order of response.data) ids.add(order.id);
      if (page * response.meta.per_page >= expected) break;
      if (!response.data.length || page === 20)
        throw new Error("Order history exceeds the reconciliation bound.");
    }
    if (ids.size !== expected || ids.size > 200)
      throw new Error(
        "Order history could not be reconciled completely within its safe limit.",
      );
    const result: ProviderOrder[] = [];
    const list = [...ids];
    for (let index = 0; index < list.length; index += 4) {
      result.push(
        ...(await Promise.all(
          list.slice(index, index + 4).map(async (id) => {
            return this.one(id);
          }),
        )),
      );
    }
    return result;
  }
}
export function getCommerceOrdersApi() {
  const token = process.env.HOSTINGER_API_TOKEN?.trim();
  const storeId = process.env.HOSTINGER_STORE_ID?.trim();
  if (!token || !storeId) throw new Error("Management configuration required.");
  return new CommerceOrdersApi(token, storeId);
}
