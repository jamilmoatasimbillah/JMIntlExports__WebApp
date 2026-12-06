import type { ReviewOrder } from "@/shared/types/order-confirmation";

export function orderDecisionReasons(order: ReviewOrder) {
  if (order.environment === "mixed") {
    const reason = "Mixed test and production items are held for review.";
    return { confirm: reason, reject: reason };
  }
  if (order.decision !== "pending")
    return {
      confirm: "A decision is already recorded.",
      reject: "A decision is already recorded.",
    };
  if (!order.paymentReady) {
    const reason =
      "Hostinger has not confirmed payment settlement. Refresh after payment is settled.";
    return { confirm: reason, reject: reason };
  }
  if (order.items.some((item) => item.needsReview))
    return {
      confirm: "Review the order's item or payment changes before confirming.",
      reject: null,
    };
  const required = new Map<string, number>();
  for (const item of order.items)
    required.set(
      item.variantId,
      (required.get(item.variantId) ?? 0) + item.quantity,
    );
  if (order.items.some((item) => item.onHand < required.get(item.variantId)!))
    return {
      confirm:
        "Insufficient local stock. Receive stock before confirming this order.",
      reject: null,
    };
  return { confirm: null, reject: null };
}
