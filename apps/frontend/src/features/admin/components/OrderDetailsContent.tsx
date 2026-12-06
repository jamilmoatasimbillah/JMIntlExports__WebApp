"use client";

import Link from "next/link";

import { EditorSection } from "@/features/admin/components/AdminEditorLayout";
import {
  OrderTimeline,
  orderTime,
} from "@/features/admin/components/OrderTimeline";
import { RefundCasePanel } from "@/features/admin/components/RefundCasePanel";

import { Button } from "@/shared/ui/atoms/Button";
import { DataTable, TablePagination } from "@/shared/ui/organisms/DataTable";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { orderPaymentLabel } from "@/shared/utils/order-payment";
import { refundPresentation } from "@/shared/utils/refund-presentation";
import type { OrderDetails as Details } from "@/shared/types/order-details";

export function OrderDetailsContent({
  details,
  busy,
  refreshFailed = false,
  refresh,
  openRefund,
  page,
}: {
  details: Details;
  busy: boolean;
  refreshFailed?: boolean;
  refresh: () => void;
  openRefund: () => void;
  page: (page: number) => void;
}) {
  const presentation = refundPresentation(details);
  const money = (amount: number | null) =>
    amount === null
      ? "Not provided"
      : `${details.currency} ${displayUnits(amount, details.currency)}`;
  const contradiction =
    details.review?.decision === "rejected" &&
    ["fulfilled", "partially_fulfilled", "shipped", "delivered"].includes(
      details.fulfillmentStatus ?? "",
    );

  return (
    <>
      {details.environment !== "production" && (
        <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          {details.environment === "test" ? "[TEST] Order from test products. Payment status is reported separately by Hostinger." : "[MIXED] Test and production items or unknown items require review. Stock decisions and refund edits are blocked."}
        </p>
      )}

      <header className="border-b border-stone-200 pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1
              id="order-details-heading"
              tabIndex={-1}
              className="text-2xl font-semibold"
            >
              {details.displayId
                ? `Order #${details.displayId}`
                : "Order details"}
            </h1>
            <p className="mt-2 text-xs text-stone-600">
              Placed {orderTime(details.placedAt)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {presentation.mode === "hidden" &&
              presentation.canEdit &&
              !refreshFailed && (
                <details className="relative text-sm">
                  <summary className="min-h-10 cursor-pointer rounded-lg border border-stone-300 bg-white px-3 py-2">
                    Order actions
                  </summary>
                  <div className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-stone-200 bg-white p-2 shadow-lg">
                    <button
                      type="button"
                      onClick={openRefund}
                      disabled={busy}
                      className="min-h-10 w-full rounded px-3 py-2 text-left text-sm hover:bg-stone-100"
                    >
                      Start refund follow-up
                    </button>
                  </div>
                </details>
              )}
            <Button
              type="button"
              disabled={busy}
              onClick={refresh}
              className="rounded-lg px-4 py-2 text-xs"
            >
              {busy ? "Refreshing…" : "Refresh from Hostinger"}
            </Button>
          </div>
        </div>
        <dl className="mt-4 flex flex-wrap gap-2 text-xs">
          {[
            [
              "Decision",
              details.review?.decision ?? "Historical / unavailable",
            ],
            [
              "Payment",
              orderPaymentLabel(
                details.paymentStatus,
                details.review?.paymentReady ?? false,
              ),
            ],
            [
              "Hostinger fulfillment",
              details.fulfillmentStatus ?? "Not provided",
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex flex-wrap gap-1 rounded-full border border-stone-200 bg-white px-3 py-2"
            >
              <dt className="text-stone-600">{label}:</dt>
              <dd className="font-medium capitalize text-stone-900">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs leading-5 text-stone-600">
          Last checked {orderTime(details.observedAt)}
          {details.refreshError || refreshFailed
            ? " · Cached details — refresh required"
            : ""}
        </p>
      </header>

      {(details.refreshError || refreshFailed) && (
        <p
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"
        >
          {details.refreshError ||
            "The last refresh failed. Details may be outdated; refresh before updating progress."}
        </p>
      )}
      {contradiction && presentation.mode !== "attention" && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Rejected in this app; Hostinger reports{" "}
          {details.fulfillmentStatus?.replaceAll("_", " ")}. Review fulfillment
          and refund evidence separately.
        </p>
      )}
      {presentation.mode === "attention" && (
        <RefundCasePanel
          details={details}
          busy={busy || refreshFailed}
          open={openRefund}
        />
      )}
      {presentation.mode !== "attention" &&
        details.review?.decision === "pending" && (
          <p className="rounded-lg border border-stone-200 bg-white p-4 text-sm leading-6 text-stone-700">
            Awaiting an admin decision.{" "}
            <Link href="/admin/orders" className="font-medium underline">
              Review stock and confirm or reject in Orders
            </Link>
            .
          </p>
        )}

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5 xl:col-start-1">
          <EditorSection
            title="Order items"
            description="Ordered quantities and current local stock; fulfillment is reported by Hostinger."
          >
            <DataTable<Details["items"][number]>
              label="Order line items"
              rows={details.items}
              rowId={(row) => row.id}
              empty="No supported item details are available."
              columns={[
                {
                  id: "item",
                  label: "Item / SKU",
                  render: (item) => (
                    <div className="min-w-36">
                      <p>{item.title}</p>
                      <p className="mt-1 text-xs text-stone-600">
                        {item.sku ?? "Not provided"}
                      </p>
                    </div>
                  ),
                },
                {
                  id: "qty",
                  label: "Ordered",
                  numeric: true,
                  render: (item) => item.quantity,
                },
                {
                  id: "price",
                  label: "Unit price",
                  numeric: true,
                  render: (item) => money(item.unitPrice),
                },
                {
                  id: "stock",
                  label: "Local stock",
                  numeric: true,
                  render: (item) => item.localStock ?? "Unknown",
                },
                {
                  id: "fulfillment",
                  label: "Fulfilled / returned",
                  numeric: true,
                  render: (item) =>
                    `${item.fulfilled ?? "Unknown"} / ${item.returned}`,
                },
              ]}
            />
          </EditorSection>

          <EditorSection title="Payment">
            <dl className="grid gap-4 text-sm sm:grid-cols-3">
              {(
                [
                  ["Order total", details.total],
                  ["Paid", details.paidTotal],
                  ["Hostinger refunded", details.providerRefundedTotal],
                ] as const
              ).map(([label, amount]) => (
                <div key={label}>
                  <dt className="text-xs text-stone-600">{label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {money(amount)}
                  </dd>
                </div>
              ))}
            </dl>
            <details className="mt-4 text-sm">
              <summary className="min-h-8 cursor-pointer py-1 text-stone-700 underline">
                Payment breakdown
              </summary>
              <dl className="mt-3 space-y-2">
                {(
                  [
                    ["Subtotal", details.breakdown?.subtotal ?? null],
                    ["Discount", details.breakdown?.discount ?? null],
                    ["Tax", details.breakdown?.tax ?? null],
                    ["Shipping", details.breakdown?.shipping ?? null],
                  ] as const
                ).map(([label, amount]) => (
                  <div
                    key={label}
                    className="flex flex-wrap justify-between gap-2"
                  >
                    <dt className="text-stone-600">{label}</dt>
                    <dd className="tabular-nums">{money(amount)}</dd>
                  </div>
                ))}
              </dl>
            </details>
            {presentation.mode === "history" && (
              <RefundCasePanel
                details={details}
                busy={busy || refreshFailed}
                open={openRefund}
              />
            )}
          </EditorSection>
        </div>

        <aside className="min-w-0 space-y-5 xl:col-start-2 xl:row-start-1 xl:row-span-2">
          <EditorSection title="Customer & delivery">
            {details.customer ? (
              <div className="space-y-4 break-words text-sm leading-6">
                <p>{details.customer.email ?? "Email not provided"}</p>
                {details.customer.phone && <p>{details.customer.phone}</p>}
                <div>
                  <h3 className="mb-1 text-xs font-medium text-stone-600">
                    Shipping address
                  </h3>
                  {details.customer.shipping.length ? (
                    <address className="not-italic">
                      {details.customer.shipping.map((line, index) => (
                        <p key={index}>{line}</p>
                      ))}
                    </address>
                  ) : (
                    <p>Not provided</p>
                  )}
                </div>
                <div>
                  <h3 className="mb-1 text-xs font-medium text-stone-600">
                    Billing address
                  </h3>
                  {details.customer.billing.length ? (
                    <address className="not-italic">
                      {details.customer.billing.map((line, index) => (
                        <p key={index}>{line}</p>
                      ))}
                    </address>
                  ) : (
                    <p>Not provided</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm leading-6 text-stone-600">
                Customer details are unavailable. Refresh to retrieve them from
                Hostinger.
              </p>
            )}
          </EditorSection>
          <details className="rounded-xl border border-stone-200 bg-white px-5 py-4 text-xs">
            <summary className="min-h-8 cursor-pointer py-1 font-medium text-stone-800">
              Order references
            </summary>
            <dl className="mt-3 space-y-3 leading-5">
              <div>
                <dt className="text-stone-600">Hostinger order ID</dt>
                <dd className="break-all font-mono">{details.id}</dd>
              </div>
              <div>
                <dt className="text-stone-600">Hostinger order status</dt>
                <dd className="capitalize">{details.status}</dd>
              </div>
              <div>
                <dt className="text-stone-600">Imported into this app</dt>
                <dd>{orderTime(details.importedAt)}</dd>
              </div>
              {details.review?.reason && (
                <div>
                  <dt className="text-stone-600">Admin decision reason</dt>
                  <dd className="break-words">{details.review.reason}</dd>
                </div>
              )}
            </dl>
          </details>
        </aside>

        <section
          id="order-timeline"
          className="min-w-0 scroll-mt-5 xl:col-start-1"
        >
          <EditorSection
            title="Order timeline"
            description="Newest first · provider events, observed changes and admin actions."
            footer={
              <TablePagination
                page={details.timelinePage}
                pageSize={25}
                total={details.timelineTotal}
                change={page}
                disabled={busy}
              />
            }
          >
            <OrderTimeline
              events={details.events}
              currency={details.currency}
            />
          </EditorSection>
        </section>
      </div>
    </>
  );
}
