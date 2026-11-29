import type { Availability, StockInput, StockObservation } from "@/shared/types/stock";

export function stockDecision(
  input: StockInput,
  observation: StockObservation,
  physical: boolean,
  eligible: boolean,
  checkedAt: string,
): Availability {
  const quantity = observation.quantity;
  const valid = quantity !== null && Number.isSafeInteger(quantity) && quantity >= 0 && quantity <= 2147483647;
  const state: Availability["state"] = !eligible || !observation.available
    ? "unavailable"
    : physical && !observation.manageInventory
      ? "untracked"
      : observation.manageInventory && !valid
        ? "unknown"
        : observation.manageInventory && quantity === 0
          ? "out_of_stock"
          : observation.manageInventory && quantity! < input.quantity
            ? "insufficient_stock"
            : "in_stock";

  return {
    variantId: input.variantId,
    productId: observation.productId,
    state,
    requestedQuantity: input.quantity,
    canOrder: state === "in_stock",
    checkedAt,
    stale: false,
  };
}
