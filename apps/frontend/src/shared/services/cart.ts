import "server-only";

import { getMysqlPool } from "@/shared/database/mysql";
import { localStorefrontProduct } from "@/shared/database/catalogue-storefront";
import { isTestApp } from "@/shared/config/app-environment";
import { checkAvailability } from "@/shared/services/stock-availability";
import { StockNotFound } from "@/shared/services/stock-errors";
import type { CartItem, CartLine, CartReview } from "@/shared/types/cart";
import { normalizeCart } from "@/shared/utils/cart";

export const cartDependencies = {
  pool: getMysqlPool,
  product: localStorefrontProduct,
  availability: checkAvailability,
};

export async function reviewCart(
  values: CartItem[],
  live = false,
): Promise<CartReview> {
  const items = normalizeCart(values);
  const lines: CartLine[] = [];
  // Deliberately bound and sequential: availability takes the existing store lock.
  for (const item of items) {
    const row = (
      await cartDependencies.pool().query<{
        product_id: string;
      }>(`SELECT v.product_id FROM catalogue_variants v JOIN catalogue_products p ON p.id=v.product_id WHERE v.id=$1 AND v.active=1 AND p.status='published' AND p.is_test=$2`, [item.variantId, isTestApp()])
    ).rows[0];
    const product = row ? await cartDependencies.product(row.product_id) : null;
    const variant = product?.variants.find(
      (value) => value.id === item.variantId,
    );
    const price = variant?.prices[0] ?? null;
    const line: CartLine = {
      ...item,
      productId: product?.id ?? null,
      title: product?.title ?? "Unavailable product",
      variantTitle: variant?.title ?? "Removed or unavailable variant",
      image: product?.thumbnail ?? null,
      price,
      available: !!variant?.is_available && !!price,
      message:
        variant?.is_available && price
          ? "Availability checked before checkout"
          : "This variant is currently unavailable. Remove it or try again later.",
    };
    if (live && line.available) {
      try {
        const result = await cartDependencies.availability(item);
        line.available = result.canOrder;
        line.message = result.canOrder
          ? result.state === "awaiting_confirmation"
            ? "Available to order · admin confirmation follows payment"
            : "Available to order"
          : "This quantity cannot be confirmed. Adjust it or try again.";
      } catch (error) {
        if (!(error instanceof StockNotFound)) throw error;
        line.available = false;
        line.message = "This variant is no longer available.";
      }
    }
    if (
      price &&
      !Number.isSafeInteger((price.sale_amount ?? price.amount) * item.quantity)
    ) {
      line.available = false;
      line.message = "This quantity exceeds the supported total.";
    }
    lines.push(line);
  }
  const currencies = new Set(
    lines.flatMap((line) =>
      line.price ? [line.price.currency_code.toUpperCase()] : [],
    ),
  );
  if (currencies.size > 1)
    for (const line of lines)
      line.message = "Order products in one currency at a time.";
  const total = lines.reduce(
    (sum, line) =>
      sum +
      (line.price
        ? (line.price.sale_amount ?? line.price.amount) * line.quantity
        : 0),
    0,
  );
  return {
    lines,
    checked: live,
    canCheckout:
      !!lines.length &&
      lines.every((line) => line.available) &&
      currencies.size === 1 &&
      Number.isSafeInteger(total),
  };
}
