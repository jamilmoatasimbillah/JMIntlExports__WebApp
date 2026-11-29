"use client";

import Link from "next/link";

import { useOrderDetails } from "@/features/admin/order-details-useLogic";
import { EditorSection } from "@/features/admin/components/AdminEditorLayout";
import {
  OrderTimeline,
  orderTime,
} from "@/features/admin/components/OrderTimeline";
import { RefundSummary } from "@/features/admin/components/RefundSummary";
import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { DataTable, TablePagination } from "@/shared/ui/organisms/DataTable";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { orderPaymentLabel } from "@/shared/utils/order-payment";
import {
  refundLabels,
  refundTransitions,
} from "@/shared/utils/refund-workflow";
import type { OrderDetails as Details } from "@/shared/types/order-details";

export function OrderDetails({ id }: { id: string }) {
  const logic = useOrderDetails(id);
  const details = logic.details;
  const blocked = logic.loading || logic.pending;
  const maximum =
    details?.paidTotal === null || !details
      ? 0
      : details.paidTotal -
        (details.refund.state === "not_requested"
          ? (details.providerRefundedTotal ?? 0)
          : details.refund.providerRefundBaseline);
  const noFurtherRefund =
    maximum <= 0 ||
    (details?.refund.state === "refunded" &&
      (details.refund.requestedAmount ?? 0) >= maximum);
  const money = (amount: number | null) =>
    amount === null || !details
      ? "Not provided"
      : `${details.currency} ${displayUnits(amount, details.currency)}`;

  return (
    <main className="min-w-0 space-y-6">
      <header>
        <Link href="/admin/orders" className="text-sm text-stone-500 underline">
          ← Orders
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Order details
            </p>
            <h1 className="mt-2 break-all text-2xl font-semibold">
              {details?.displayId ? `Order #${details.displayId}` : "Order"}
            </h1>
            <p className="mt-2 break-all font-mono text-xs text-stone-500">
              {id}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => void logic.refresh()}
            disabled={blocked}
            className="rounded-lg px-4 py-2 text-xs"
          >
            {logic.loading ? "Refreshing…" : "Refresh from Hostinger"}
          </Button>
        </div>
      </header>

      {logic.loading && !details && (
        <p role="status" className="text-sm text-stone-500">
          Loading order details…
        </p>
      )}
      {logic.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-4 text-sm text-red-800"
        >
          {logic.error}
        </p>
      )}
      {logic.message && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          {logic.message}
        </p>
      )}
      {details?.refreshError && (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-900"
        >
          {details.refreshError}
        </p>
      )}

      {details && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              [
                "Local decision",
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
                className="rounded-xl border border-stone-200 bg-white p-5"
              >
                <p className="text-xs text-stone-400">{label}</p>
                <p className="mt-2 break-words text-sm font-medium capitalize">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-6">
              <EditorSection
                title="Order items"
                description="Ordered items and current local stock. Confirmation, payment and fulfillment are separate states."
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
                        <div className="min-w-40">
                          <p>{item.title}</p>
                          <p className="mt-1 text-xs text-stone-400">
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

              <EditorSection
                title="Refund follow-up"
                description="Record the progress of a refund processed outside this application."
              >
                <RefundSummary details={details} />
                <form
                  onSubmit={logic.submit}
                  className="mt-6 border-t border-stone-100 pt-5"
                  noValidate
                >
                  <fieldset
                    disabled={
                      blocked ||
                      !!details.refreshError ||
                      details.paidTotal === null ||
                      noFurtherRefund
                    }
                    className="space-y-4"
                  >
                    {logic.refundStale && (
                      <p role="alert" className="text-sm text-amber-900">
                        Refund progress changed while you were editing. Your
                        values were kept. Reload the form before submitting.
                      </p>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-xs text-stone-600">
                        Next refund step
                        <select
                          className={inputClass}
                          {...logic.form.register("state")}
                        >
                          {refundTransitions[details.refund.state].map(
                            (state) => (
                              <option key={state} value={state}>
                                {refundLabels[state]}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                      <label className="text-xs text-stone-600">
                        Requested total · {details.currency}
                        <Input
                          inputMode="decimal"
                          {...logic.form.register("requestedAmount")}
                          aria-invalid={
                            !!logic.form.formState.errors.requestedAmount
                          }
                        />
                      </label>
                      <label className="text-xs text-stone-600">
                        Cumulative admin-recorded refund · {details.currency}
                        <Input
                          inputMode="decimal"
                          {...logic.form.register("recordedAmount")}
                          aria-invalid={
                            !!logic.form.formState.errors.recordedAmount
                          }
                        />
                      </label>
                      <label className="text-xs text-stone-600">
                        External reference / evidence
                        <Input
                          {...logic.form.register("reference")}
                          maxLength={200}
                        />
                      </label>
                    </div>
                    <label className="block text-xs text-stone-600">
                      Reason for this update
                      <textarea
                        {...logic.form.register("reason")}
                        rows={3}
                        maxLength={1000}
                        className={`${inputClass} resize-y`}
                        aria-invalid={!!logic.form.formState.errors.reason}
                      />
                    </label>
                    {Object.values(logic.form.formState.errors).map(
                      (error, index) => (
                        <p
                          key={index}
                          role="alert"
                          className="text-xs text-red-800"
                        >
                          {error.message}
                        </p>
                      ),
                    )}
                    <p className="text-xs leading-5 text-stone-400">
                      Use a partial or full refund step to increase the recorded
                      amount, and enter a reference. No refund transfer, order
                      cancellation, customer notification or stock restocking is
                      performed here.
                    </p>
                    <div className="flex flex-wrap justify-between gap-3">
                      <button
                        type="button"
                        onClick={logic.resetRefund}
                        disabled={blocked}
                        className="min-h-10 text-xs underline"
                      >
                        Reload refund form
                      </button>
                      <Button
                        disabled={blocked || logic.refundStale}
                        className="rounded-lg px-4 py-2 text-xs"
                      >
                        {logic.pending ? "Recording…" : "Record refund update"}
                      </Button>
                    </div>
                  </fieldset>
                  {noFurtherRefund && details.paidTotal !== null && (
                    <p className="mt-3 text-xs text-stone-500">
                      No additional refundable amount remains for this
                      follow-up.
                    </p>
                  )}
                  {details.paidTotal === null && (
                    <p className="mt-3 text-xs text-amber-900">
                      A known paid amount is required before recording refund
                      progress.
                    </p>
                  )}
                </form>
              </EditorSection>

              <EditorSection
                title="Order timeline"
                description="Newest events first. Observations show when this app saw a change; earlier provider transitions are not invented."
                footer={
                  <TablePagination
                    page={details.timelinePage}
                    pageSize={25}
                    total={details.timelineTotal}
                    change={(page) => void logic.page(page)}
                    disabled={blocked}
                  />
                }
              >
                <OrderTimeline
                  events={details.events}
                  currency={details.currency}
                />
              </EditorSection>
            </div>

            <aside className="min-w-0 space-y-6">
              <EditorSection title="Amounts">
                <dl className="space-y-3 text-sm">
                  {[
                    ["Subtotal", details.breakdown?.subtotal ?? null],
                    ["Discount", details.breakdown?.discount ?? null],
                    ["Tax", details.breakdown?.tax ?? null],
                    ["Shipping", details.breakdown?.shipping ?? null],
                    ["Order total", details.total],
                    ["Paid", details.paidTotal],
                    ["Hostinger refunded", details.providerRefundedTotal],
                  ].map(([label, amount]) => (
                    <div
                      key={String(label)}
                      className="flex flex-wrap justify-between gap-2"
                    >
                      <dt className="text-stone-500">{label}</dt>
                      <dd className="font-medium">
                        {money(amount as number | null)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </EditorSection>

              <EditorSection title="Customer & delivery">
                {details.customer ? (
                  <div className="space-y-4 break-words text-sm leading-6">
                    <p>{details.customer.email ?? "Email not provided"}</p>
                    {details.customer.phone && <p>{details.customer.phone}</p>}
                    <div>
                      <h3 className="text-xs font-medium text-stone-400">
                        Shipping address
                      </h3>
                      {details.customer.shipping.length ? (
                        <address className="not-italic">
                          {details.customer.shipping.map((line, index) => (
                            <p key={index}>{line}</p>
                          ))}
                        </address>
                      ) : (
                        <p className="text-xs text-stone-500">Not provided</p>
                      )}
                    </div>
                    <div>
                      <h3 className="text-xs font-medium text-stone-400">
                        Billing address
                      </h3>
                      {details.customer.billing.length ? (
                        <address className="not-italic">
                          {details.customer.billing.map((line, index) => (
                            <p key={index}>{line}</p>
                          ))}
                        </address>
                      ) : (
                        <p className="text-xs text-stone-500">Not provided</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs leading-6 text-stone-500">
                    Customer details are not loaded. Refresh to retrieve them
                    from Hostinger.
                  </p>
                )}
              </EditorSection>

              <EditorSection title="Order record">
                <dl className="space-y-4 text-xs leading-6">
                  <div>
                    <dt className="text-stone-400">Hostinger order status</dt>
                    <dd className="capitalize">{details.status}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Placed in Hostinger</dt>
                    <dd>{orderTime(details.placedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Imported into this app</dt>
                    <dd>{orderTime(details.importedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">
                      Last provider observation
                    </dt>
                    <dd>{orderTime(details.observedAt)}</dd>
                  </div>
                  {details.review?.reason && (
                    <div>
                      <dt className="text-stone-400">Admin decision reason</dt>
                      <dd className="break-words">{details.review.reason}</dd>
                    </div>
                  )}
                </dl>
              </EditorSection>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
