import type { StorefrontVariant } from "@/shared/types/storefront";
import { formatPrice } from "@/shared/utils/storefront";

export function variantPriceRange(
  variants: StorefrontVariant[],
  currency: string,
) {
  const prices = variants.flatMap((variant) =>
    variant.prices.filter(
      (price) => price.currency_code.toUpperCase() === currency.toUpperCase(),
    ),
  );
  if (!prices.length) return null;
  const values = prices.map((price) => price.sale_amount ?? price.amount);
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max
    ? formatPrice(prices[0], min)
    : `${formatPrice(prices[0], min)}–${formatPrice(prices[0], max)}`;
}
