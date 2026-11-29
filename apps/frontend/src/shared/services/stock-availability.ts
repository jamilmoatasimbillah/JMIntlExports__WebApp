import "server-only";

import { StorefrontApi } from "@/shared/api/storefront.api";
import { getAdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import {
  withStockLock,
  persistStock,
  markStockFailed,
} from "@/shared/database/stock";
import { canQuickCheckout } from "@/shared/utils/storefront";
import { stockDecision } from "@/shared/utils/stock";
import { stockInputSchema, type Availability } from "@/shared/types/stock";

import { StockNotFound } from "@/shared/services/stock-errors";
export { StockNotFound } from "@/shared/services/stock-errors";
export { catalogueAvailability as checkAvailability } from "@/shared/services/catalogue-availability";

export async function checkLegacyAvailability(
  values: unknown,
): Promise<Availability> {
  const input = stockInputSchema.parse(values);
  const storeId = process.env.HOSTINGER_STORE_ID?.trim();
  if (!storeId) throw new Error("Store configuration required.");

  return withStockLock(storeId, input.variantId, async (client) => {
    try {
      const context = await new StorefrontApi(
        process.env.HOSTINGER_SALES_CHANNEL_ID ?? "",
      ).checkoutContext(input.variantId);
      if (!context) throw new StockNotFound();

      const product = await getAdminCatalogueApi().product(context.product.id);
      const variant = product.variants.find(
        (item) => item.id === input.variantId,
      );
      if (!variant || product.status !== "published") throw new StockNotFound();

      const observation = {
        variantId: input.variantId,
        productId: product.id,
        manageInventory: variant.manage_inventory,
        quantity: variant.inventory_quantity,
        available: context.variant.is_available,
      };
      const checkedAt = await persistStock(client, storeId, observation);
      const eligible =
        canQuickCheckout({ ...context.product, variants: [context.variant] }) &&
        context.variant.prices.some(
          (price) =>
            price.currency_code.toLowerCase() ===
            context.metadata.default_currency_code.toLowerCase(),
        ) &&
        (context.metadata.has_payment_methods ||
          context.metadata.is_test_payment_enabled);

      return stockDecision(
        input,
        observation,
        product.type === "physical",
        eligible,
        checkedAt,
      );
    } catch (error) {
      await markStockFailed(client, storeId, input.variantId);
      throw error;
    }
  });
}
