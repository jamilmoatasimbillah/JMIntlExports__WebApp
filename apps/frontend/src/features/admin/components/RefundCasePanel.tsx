import type { OrderDetails } from "@/shared/types/order-details";
import { refundPresentation } from "@/shared/utils/refund-presentation";
import { refundLabels } from "@/shared/utils/refund-workflow";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { Button } from "@/shared/ui/atoms/Button";
import { orderTime } from "@/features/admin/components/OrderTimeline";

export function RefundCasePanel({
  details,
  busy,
  open,
}: {
  details: OrderDetails;
  busy: boolean;
  open: () => void;
}) {
  const presentation = refundPresentation(details);
  if (presentation.mode === "hidden") return null;
  const money = (amount: number | null) =>
    amount === null
      ? "Not provided"
      : `${details.currency} ${displayUnits(amount, details.currency)}`;
  const summary = (
    <>
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
        {(
          [
            ["Requested", details.refund.requestedAmount],
            ["Recorded externally", details.refund.recordedAmount],
            ["Hostinger reported", details.providerRefundedTotal],
          ] as const
        ).map(([label, amount]) => (
          <div key={label}>
            <dt className="text-xs text-stone-600">{label}</dt>
            <dd className="mt-1 font-medium tabular-nums">{money(amount)}</dd>
          </div>
        ))}
      </dl>
      {presentation.discrepancy && (
        <p className="mt-4 text-sm leading-6 text-amber-950">
          Review refund amounts: external records and Hostinger observations
          differ. Provider reporting may lag; verify evidence before taking any
          further payment action.
        </p>
      )}
      {!presentation.known && (
        <p className="mt-3 text-sm leading-6 text-stone-700">
          Payment amounts are unknown. Refresh and review payment before
          updating progress.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-stone-600">
          Last updated {orderTime(details.refund.updatedAt)}
        </p>
        {presentation.canEdit && (
          <Button
            type="button"
            disabled={busy}
            onClick={open}
            className="rounded-lg px-4 py-2 text-xs"
          >
            {presentation.action}
          </Button>
        )}
      </div>
      <details className="mt-4 text-xs text-stone-700">
        <summary className="min-h-8 cursor-pointer py-1 underline">
          Evidence &amp; refund details
        </summary>
        <div className="space-y-2 pt-2 leading-5">
          {presentation.active && presentation.remainingToRecord !== null && (
            <p className="mt-3 text-xs leading-5 text-stone-700">
              Remaining to record against this request:{" "}
              {money(presentation.remainingToRecord)}. This is separate from the
              provider remaining paid balance of{" "}
              {money(presentation.remainingPaid)}.
            </p>
          )}
          <p className="break-words">
            {details.refund.reason ?? "No operator reason recorded."}
          </p>
          <p className="break-all">
            Reference: {details.refund.reference ?? "Not provided"}
          </p>
          <p>
            Records external refund progress; does not send money or restock
            items.
          </p>
          <p>Provider last checked: {orderTime(details.observedAt)}</p>
          <a
            href="#order-timeline"
            className="inline-block min-h-8 py-1 underline"
          >
            View order timeline
          </a>
        </div>
      </details>
    </>
  );

  if (presentation.mode === "history") {
    return (
      <details className="mt-5 border-t border-stone-200 pt-4">
        <summary
          id="refund-history"
          tabIndex={-1}
          className="min-h-10 cursor-pointer text-sm font-medium text-stone-800"
        >
          {presentation.title} ·{" "}
          {details.refund.state === "not_requested"
            ? money(details.providerRefundedTotal)
            : refundLabels[details.refund.state]}
          {presentation.discrepancy && (
            <span className="ml-2 text-amber-900">· Review amounts</span>
          )}
        </summary>
        {summary}
      </details>
    );
  }

  return (
    <section
      aria-labelledby="refund-attention-title"
      className="rounded-xl border border-amber-200 bg-amber-50 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="refund-attention-title"
          className="font-semibold text-stone-900"
        >
          {presentation.title}
        </h2>
        <span className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-medium text-amber-950">
          {refundLabels[details.refund.state]}
        </span>
      </div>
      {details.review?.decision === "rejected" && (
        <p className="mt-2 text-sm text-stone-700">
          {[
            "fulfilled",
            "partially_fulfilled",
            "shipped",
            "delivered",
          ].includes(details.fulfillmentStatus ?? "")
            ? `Rejected in this app; Hostinger reports ${details.fulfillmentStatus?.replaceAll("_", " ")}. Review fulfillment and refund evidence separately.`
            : "The order was rejected in this app. Review its external refund progress."}
        </p>
      )}
      {summary}
    </section>
  );
}
