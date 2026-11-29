import { z } from "zod";

import { BaseApi } from "@/shared/api/_base.api";
import { availabilitySchema, type StockInput } from "@/shared/types/stock";

export class CheckoutApi extends BaseApi {
  constructor() {
    super("/api");
  }

  async availability(input: StockInput) {
    return availabilitySchema.parse(await this.get("/stock/availability", input));
  }

  async checkout(input: StockInput, requestId: string) {
    const response = z.object({ url: z.url() }).parse(await this.post("/checkout", input, { "Idempotency-Key": requestId }));
    const url = new URL(response.url);
    if (url.protocol !== "https:" || url.hostname !== "checkout.hostinger.com" || url.username || url.password || url.port) throw new Error("Invalid checkout URL.");

    return response.url;
  }
}
