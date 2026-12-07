import { z } from "zod";

import { BaseApi } from "@/shared/api/_base.api";
import {
  cartReviewSchema,
  type CartItem,
  type CartCheckout,
} from "@/shared/types/cart";

export class CartApi extends BaseApi {
  constructor() {
    super("/api");
  }

  async review(items: CartItem[], checkAvailability = false) {
    return cartReviewSchema.parse(
      await this.post("/cart/review", { items, checkAvailability }),
    );
  }

  async checkout(input: CartCheckout, requestId: string) {
    const result = z
      .object({ url: z.url() })
      .parse(
        await this.post("/checkout", input, { "Idempotency-Key": requestId }),
      );
    const url = new URL(result.url);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "checkout.hostinger.com" ||
      url.username ||
      url.password ||
      url.port
    )
      throw new Error("Invalid checkout URL.");
    return result.url;
  }
}
