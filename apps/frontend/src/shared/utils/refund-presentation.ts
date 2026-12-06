import type { OrderDetails } from "@/shared/types/order-details";

type RefundContext = Pick<
  OrderDetails,
  "refund" | "paidTotal" | "providerRefundedTotal" | "refreshError"
> & { environment?: OrderDetails["environment"]; review: Pick<NonNullable<OrderDetails["review"]>, "decision"> | null };

/** Presentation only: never opens a case, changes evidence or requests money. */
export function refundPresentation(details: RefundContext) {
  const { refund, paidTotal, providerRefundedTotal } = details;
  const known = paidTotal !== null && providerRefundedTotal !== null;
  const active = [
    "requested",
    "processing",
    "partially_refunded",
    "failed",
  ].includes(refund.state);
  const hasHistory =
    refund.state !== "not_requested" || refund.recordedAmount > 0;
  const providerHistory = (providerRefundedTotal ?? 0) > 0;
  const remainingPaid = known
    ? Math.max(0, paidTotal - providerRefundedTotal)
    : null;
  const maximum = known
    ? paidTotal -
      (refund.state === "not_requested"
        ? providerRefundedTotal
        : refund.providerRefundBaseline)
    : 0;
  const rejectedReview =
    details.review?.decision === "rejected" &&
    !hasHistory &&
    (!known || (remainingPaid ?? 0) > 0);
  const mode =
    active || rejectedReview
      ? "attention"
      : hasHistory || providerHistory
        ? "history"
        : "hidden";
  const observedInCase =
    providerRefundedTotal === null
      ? null
      : Math.max(0, providerRefundedTotal - refund.providerRefundBaseline);
  const discrepancy =
    hasHistory &&
    observedInCase !== null &&
    observedInCase !== refund.recordedAmount;
  const canIncrease =
    refund.state !== "refunded" || (refund.requestedAmount ?? 0) < maximum;
  const eligible =
    known && maximum > 0 && canIncrease && (active || (remainingPaid ?? 0) > 0);

  return {
    mode,
    active,
    known,
    discrepancy,
    remainingPaid,
    remainingToRecord:
      refund.requestedAmount === null
        ? null
        : Math.max(0, refund.requestedAmount - refund.recordedAmount),
    canEdit: eligible && !details.refreshError && details.environment !== "mixed",
    title:
      !known && (active || rejectedReview)
        ? "Review payment details"
        : refund.state === "failed"
          ? "Refund needs attention"
          : active && details.review?.decision === "rejected"
            ? "Refund needs attention"
            : active
              ? "Refund follow-up"
              : rejectedReview
                ? "Refund needs attention"
                : providerHistory && !hasHistory
                  ? "Hostinger-reported refund"
                  : "Refund history",
    action:
      refund.state === "not_requested"
        ? "Start refund follow-up"
        : refund.state === "cancelled"
          ? "Reopen follow-up"
          : refund.state === "refunded"
            ? "Request additional refund"
            : "Update refund progress",
  } as const;
}
