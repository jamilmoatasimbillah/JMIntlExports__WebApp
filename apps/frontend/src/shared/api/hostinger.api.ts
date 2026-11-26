import "server-only";

import { z } from "zod";

import { BaseApi } from "@/shared/api/_base.api";

const storesResponseSchema = z.object({
  data: z.array(z.object({
    id: z.string().min(1),
    name: z.string().min(1),
  })),
  meta: z.object({
    current_page: z.number().int().positive(),
    per_page: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }).optional(),
});

export type HostingerStore = z.infer<typeof storesResponseSchema>["data"][number];

class HostingerApi extends BaseApi {
  constructor(token: string) {
    super("https://developers.hostinger.com/api/ecommerce/v1", token);
  }

  async listStores(page = 1) {
    const result = storesResponseSchema.safeParse(await this.get("/stores", { page }));

    if (!result.success) {
      throw new Error("Hostinger returned an unexpected store response.");
    }

    return result.data;
  }

  async getConfiguredStore(): Promise<HostingerStore> {
    const storeId = process.env.HOSTINGER_STORE_ID?.trim();

    if (!storeId) {
      throw new Error("HOSTINGER_STORE_ID is required.");
    }

    // Bound discovery even if remote pagination metadata is malformed.
    for (let page = 1; page <= 100; page += 1) {
      const response = await this.listStores(page);
      const store = response.data.find((item) => item.id === storeId);

      if (store) {
        return store;
      }

      if (!response.meta || page * response.meta.per_page >= response.meta.total) {
        break;
      }
    }

    throw new Error("The configured store was not found in the accessible Hostinger stores.");
  }
}

export function getHostingerApi(): HostingerApi {
  const token = process.env.HOSTINGER_API_TOKEN?.trim();

  if (!token) {
    throw new Error("HOSTINGER_API_TOKEN is required.");
  }

  return new HostingerApi(token);
}
