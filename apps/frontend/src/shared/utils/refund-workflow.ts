import type { RefundState } from "@/shared/types/order-details";

export const refundLabels: Record<RefundState, string> = {
  not_requested: "Not requested",
  requested: "Requested",
  processing: "Processing externally",
  partially_refunded: "Partial refund recorded",
  refunded: "Refund recorded",
  failed: "Failed / needs attention",
  cancelled: "Follow-up cancelled",
};
export const refundTransitions: Record<RefundState, readonly RefundState[]> = {
  not_requested: ["requested"],
  requested: [
    "processing",
    "partially_refunded",
    "refunded",
    "failed",
    "cancelled",
  ],
  processing: ["partially_refunded", "refunded", "failed", "cancelled"],
  partially_refunded: [
    "processing",
    "partially_refunded",
    "refunded",
    "failed",
    "cancelled",
  ],
  refunded: ["requested"],
  failed: [
    "requested",
    "processing",
    "partially_refunded",
    "refunded",
    "cancelled",
  ],
  cancelled: ["requested"],
};

export function refundChangeError(input: {
  from: RefundState;
  to: RefundState;
  oldTarget: number | null;
  oldAmount: number;
  target: number;
  amount: number;
  maximum: number;
  reference: string;
}): string | null {
  if (!refundTransitions[input.from].includes(input.to))
    return "Choose a valid next refund step.";
  if (
    !Number.isSafeInteger(input.target) ||
    input.target <= 0 ||
    input.target > input.maximum
  )
    return "Requested refund exceeds the known refundable amount.";
  if (
    !Number.isSafeInteger(input.amount) ||
    input.amount < input.oldAmount ||
    input.amount > input.target
  )
    return "Recorded refunds must not decrease or exceed the requested total.";
  if (input.from === "refunded" && input.target <= (input.oldTarget ?? 0))
    return "A further refund request must increase the previous requested total.";
  if (
    input.to === "partially_refunded" &&
    !(input.amount > 0 && input.amount < input.target)
  )
    return "A partial refund must be positive and below the requested total.";
  if (input.to === "refunded" && input.amount !== input.target)
    return "A fully recorded refund must cover the requested total.";
  if (
    !["partially_refunded", "refunded"].includes(input.to) &&
    input.amount !== input.oldAmount
  )
    return "Record changed refund amounts in a partial or completed refund step.";
  if (input.amount > 0 && !input.reference.trim())
    return "Enter the external refund reference or evidence.";
  return null;
}
