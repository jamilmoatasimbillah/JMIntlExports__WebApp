import {
  cartItemsSchema,
  cartCheckoutSchema,
  type CartItem,
  type CartCheckout,
} from "@/shared/types/cart";

/** Merge duplicate variant quantities and keep a deterministic order for checkout receipts. */
export function normalizeCart(items: CartItem[]): CartItem[] {
  const parsed = cartItemsSchema.element.array().max(40).parse(items);
  const quantities = new Map<string, number>();
  for (const item of parsed)
    quantities.set(
      item.variantId,
      (quantities.get(item.variantId) ?? 0) + item.quantity,
    );
  return cartItemsSchema.parse(
    [...quantities]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([variantId, quantity]) => ({ variantId, quantity })),
  );
}

/** Canonical checkout includes the prices the customer has reviewed, never trusted totals. */
export function normalizeCheckout(input: CartCheckout): CartCheckout {
  const parsed = cartCheckoutSchema.parse(input);
  const lines = new Map<string, CartCheckout["items"][number]>();
  for (const item of parsed.items) {
    const previous = lines.get(item.variantId);
    if (
      previous &&
      (previous.amount !== item.amount || previous.currency !== item.currency)
    )
      throw new Error("Conflicting prices for a variant.");
    lines.set(item.variantId, {
      ...item,
      quantity: item.quantity + (previous?.quantity ?? 0),
    });
  }
  return cartCheckoutSchema.parse({
    items: [...lines.values()].sort((a, b) =>
      a.variantId.localeCompare(b.variantId),
    ),
  });
}

/** Persist shopping intent for 30 days without saving prices or customer data. */
export function restoreCart(raw: string | null, now = Date.now()): CartItem[] {
  if (!raw) return [];
  const saved = JSON.parse(raw);
  if (
    saved.version !== 1 ||
    !Number.isFinite(saved.savedAt) ||
    now - saved.savedAt > 30 * 86400000 ||
    saved.savedAt > now + 60000
  )
    return [];
  return normalizeCart(saved.items);
}
