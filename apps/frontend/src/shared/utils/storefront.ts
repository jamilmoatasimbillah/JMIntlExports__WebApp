import type {
  StorefrontPrice,
  StorefrontProduct,
  StorefrontVariant,
} from "@/shared/types/storefront";

export function formatPrice(
  price: StorefrontPrice,
  amount = price.sale_amount ?? price.amount,
): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: price.currency.code.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits: price.currency.decimal_digits,
  }).format(amount / 10 ** price.currency.decimal_digits);
}

export function quantityLimit(variant: StorefrontVariant): number {
  if (variant.max_order_quantity !== undefined)
    return variant.max_order_quantity;
  return variant.manage_inventory
    ? Math.max(0, Math.min(10000, variant.inventory_quantity ?? 0))
    : 10000;
}

export function canQuickCheckout(product: StorefrontProduct): boolean {
  return (
    product.purchasable &&
    product.is_available &&
    ["physical", "digital"].includes(product.type.value) &&
    !product.custom_fields.some((field) => field.is_required)
  );
}

export function checkoutActionState(input: {
  selected: boolean;
  validQuantity: boolean;
  checking: boolean;
  available: boolean;
  checkoutEnabled: boolean;
  busy: boolean;
}) {
  const label = input.busy
    ? "Opening checkout…"
    : !input.selected
      ? "Choose a variant"
      : !input.validQuantity
        ? "Enter a valid quantity"
        : !input.checkoutEnabled
          ? "Checkout unavailable"
          : input.checking
            ? "Checking checkout…"
            : !input.available
              ? "Checkout unavailable"
              : "Buy now";
  return {
    label,
    disabled:
      input.busy ||
      !input.selected ||
      !input.validQuantity ||
      !input.checkoutEnabled ||
      input.checking ||
      !input.available,
  };
}

export function safeImageUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  if (/^\/api\/catalogue\/images\/[a-f0-9-]{36}$/.test(value)) return value;

  try {
    const url = new URL(value);

    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}
