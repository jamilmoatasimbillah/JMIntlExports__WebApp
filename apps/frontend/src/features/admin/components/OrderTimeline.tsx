import type { OrderEvent } from "@/shared/types/order-details";
import { refundLabels } from "@/shared/utils/refund-workflow";
import type { RefundState } from "@/shared/types/order-details";
import { displayUnits } from "@/shared/utils/admin-catalogue";

export const orderTime = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) +
      " IST"
    : "Not provided";

export function OrderTimeline({
  events,
  currency,
}: {
  events: OrderEvent[];
  currency: string;
}) {
  if (!events.length)
    return <p className="text-sm text-stone-500">No recorded events yet.</p>;
  const sourceLabels = {
    provider: "Provider timestamp",
    observation: "Observed from Hostinger",
    admin: "Admin action",
    system: "Application",
    migration: "Reconstructed from recorded history",
  };

  return (
    <ol
      aria-label="Order event timeline"
      className="space-y-5 border-l border-stone-200 pl-5"
    >
      {events.map((event) => (
        <li key={event.id} className="relative space-y-2 text-sm">
          <span
            aria-hidden="true"
            className="absolute -left-[1.55rem] top-1.5 h-2.5 w-2.5 rounded-full bg-[#244b3f]"
          />
          <p className="font-medium text-stone-800">{event.summary}</p>

          <p className="text-xs leading-5 text-stone-600">
            <time dateTime={event.occurredAt}>
              {orderTime(event.occurredAt)}
            </time>{" "}
            · {sourceLabels[event.source]}
            {event.actor ? ` · ${event.actor}` : ""}
          </p>

          {event.source === "provider" &&
            event.recordedAt !== event.occurredAt && (
              <p className="text-xs text-stone-600">
                Recorded in this app {orderTime(event.recordedAt)}
              </p>
            )}
          {typeof event.details.reason === "string" && (
            <p className="break-words leading-6 text-stone-600">
              {event.details.reason}
            </p>
          )}
          {typeof event.details.to === "string" &&
            event.details.to in refundLabels && (
              <p className="text-xs text-stone-500">
                {refundLabels[event.details.to as RefundState]}
              </p>
            )}
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-500">
            {(
              [
                ["requestedAmount", "Requested"],
                ["recordedAmount", "Admin-recorded refund"],
                ["refundedTotal", "Hostinger refunded"],
                ["paidTotal", "Hostinger paid"],
              ] as const
            ).map(([key, label]) =>
              typeof event.details[key] === "number" ? (
                <div key={key}>
                  <dt className="inline">{label}: </dt>
                  <dd className="inline">
                    {currency}{" "}
                    {displayUnits(event.details[key] as number, currency)}
                  </dd>
                </div>
              ) : null,
            )}
          </dl>
          {typeof event.details.reference === "string" && (
            <p className="break-all text-xs text-stone-500">
              Reference: {event.details.reference}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
