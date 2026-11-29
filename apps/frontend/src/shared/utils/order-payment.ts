type Payment = {
  payment_status: string;
  total?: number | null;
  paid_total?: number | null;
};

export function orderPaymentReady(order: Payment): boolean {
  const amountsKnown =
    Number.isSafeInteger(order.total) &&
    Number.isSafeInteger(order.paid_total) &&
    order.total! >= 0 &&
    order.paid_total! >= 0;
  if (order.payment_status === "captured")
    return (
      (order.total == null && order.paid_total == null) ||
      (amountsKnown && order.paid_total! >= order.total!)
    );
  return (
    order.payment_status === "not_required" &&
    amountsKnown &&
    order.paid_total! >= order.total!
  );
}

export function orderPaymentLabel(status: string, ready: boolean): string {
  if (ready)
    return status === "not_required" ? "No payment outstanding" : "Paid";
  if (status === "not_required") return "Payment details need review";
  if (/refund/.test(status)) return "Refund review required";
  if (/fail|cancel/.test(status)) return "Payment failed or cancelled";
  return "Awaiting payment confirmation";
}
