import type { ReviewOrder } from "@/shared/types/order-confirmation";
import { orderDecisionReasons } from "@/shared/utils/order-decision";

export function OrderDecisionControls({
  order,
  busy,
  choose,
}: {
  order: ReviewOrder;
  busy: boolean;
  choose: (order: ReviewOrder, decision: "confirmed" | "rejected") => void;
}) {
  if (order.decision !== "pending") return "Recorded";
  const reasons = orderDecisionReasons(order);
  const reasonId = `order-action-reason-${order.id}`;

  return (
    <div className="min-w-48 max-w-64 text-xs">
      <div className="flex gap-3">
        <button
          type="button"
          disabled={busy || !!reasons.confirm}
          onClick={() => choose(order, "confirmed")}
          className="min-h-9 text-[#244b3f] underline disabled:opacity-40"
          aria-label={`Confirm order ${order.id}`}
          aria-describedby={reasons.confirm ? reasonId : undefined}
        >
          Confirm
        </button>

        <button
          type="button"
          disabled={busy || !!reasons.reject}
          onClick={() => choose(order, "rejected")}
          className="min-h-9 text-red-800 underline disabled:opacity-40"
          aria-label={`Reject order ${order.id}`}
          aria-describedby={reasons.reject ? reasonId : undefined}
        >
          Reject
        </button>
      </div>

      {reasons.confirm && (
        <p id={reasonId} className="mt-1 leading-5 text-stone-500">
          {reasons.confirm}
        </p>
      )}
    </div>
  );
}
