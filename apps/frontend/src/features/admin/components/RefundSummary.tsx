import type { OrderDetails } from "@/shared/types/order-details";
import { refundLabels } from "@/shared/utils/refund-workflow";
import { displayUnits } from "@/shared/utils/admin-catalogue";

export function RefundSummary({
  details,
}: {
  details: Pick<
    OrderDetails,
    "refund" | "currency" | "providerRefundedTotal" | "observedAt"
  >;
}) {
  const money = (amount: number | null) =>
    amount === null
      ? "Not provided"
      : `${details.currency} ${displayUnits(amount, details.currency)}`;

  return (
    <div className="space-y-3 rounded-lg bg-stone-50 p-4 text-sm">
      <p className="font-medium">{refundLabels[details.refund.state]}</p>

      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-stone-600">
            Requested in this follow-up
          </dt>
          <dd className="mt-1">{money(details.refund.requestedAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-stone-600">
            Admin-recorded refunded amount
          </dt>
          <dd className="mt-1">{money(details.refund.recordedAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-stone-600">
            Hostinger-reported refunded total
          </dt>
          <dd className="mt-1">{money(details.providerRefundedTotal)}</dd>
        </div>
      </dl>

      <p className="text-xs leading-5 text-stone-500">
        Operator records do not prove provider settlement. Hostinger amounts are
        shown independently from the last refresh.
      </p>
      {details.refund.reference && (
        <p className="break-all text-xs text-stone-500">
          External reference: {details.refund.reference}
        </p>
      )}
      {details.refund.reason && (
        <p className="break-words text-xs leading-5 text-stone-500">
          {details.refund.reason}
        </p>
      )}
    </div>
  );
}
