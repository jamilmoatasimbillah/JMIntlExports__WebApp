"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { OrderDecisionControls } from "@/features/admin/components/OrderDecisionControls";
import { orderPaymentLabel } from "@/shared/utils/order-payment";
import { useOrders } from "@/features/admin/orders-useLogic";
import { DataTable, TablePagination } from "@/shared/ui/organisms/DataTable";
import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import type { ReviewOrder } from "@/shared/types/order-confirmation";

export function Orders() {
  const logic = useOrders();
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (logic.selected) modal.current?.showModal();
    else modal.current?.close();
  }, [logic.selected]);

  return (
    <main className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Order confirmation</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-500">
            Customers pay through Hostinger before stock confirmation.
            Confirming allocates local stock. Rejection does not refund a
            payment; handle refunds, shipping and fulfillment separately in
            Hostinger.
          </p>
        </div>

        <Button
          type="button"
          disabled={logic.loading || logic.pending}
          onClick={() => void logic.load()}
          className="rounded-lg px-4 py-2 text-xs"
        >
          Refresh orders
        </Button>
      </div>

      {logic.message && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          {logic.message}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-stone-600">
          Search order, product or SKU
          <Input
            value={logic.query}
            onChange={(event) => logic.setQuery(event.target.value)}
            maxLength={200}
          />
        </label>

        <label className="text-xs text-stone-600">
          Decision
          <select
            className={inputClass}
            value={logic.status}
            onChange={(event) => logic.setStatus(event.target.value)}
          >
            <option value="pending">Awaiting confirmation</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
            <option value="">All decisions</option>
          </select>
        </label>
      </div>

      <DataTable<ReviewOrder>
        label="Hostinger orders for admin confirmation"
        rows={logic.rows}
        rowId={(row) => row.id}
        loading={logic.loading}
        error={logic.error}
        retry={() => void logic.load()}
        empty="No matching orders. Refresh imports mapped Hostinger orders; unpaid orders cannot be confirmed."
        columns={[
          {
            id: "id",
            label: "Order / imported",
            render: (row) => (
              <div className="max-w-60">
                <Link
                  href={`/admin/orders/${row.id}`}
                  className="break-all font-mono text-xs text-[#244b3f] underline"
                  aria-label={`View order ${row.id}`}
                >
                  {row.environment === "test" ? "[TEST] " : row.environment === "mixed" ? "[MIXED · REVIEW] " : ""}{row.id}
                </Link>
                <p className="mt-1 text-xs text-stone-400">
                  {new Date(row.importedAt).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </p>
              </div>
            ),
          },
          {
            id: "items",
            label: "Product / variant",
            render: (row) => (
              <div className="min-w-44 space-y-2">
                {row.items.map((item) => (
                  <div key={item.id}>
                    <p>
                      {item.product} — {item.label}
                    </p>
                    <p className="text-xs text-stone-400">{item.sku}</p>
                  </div>
                ))}
              </div>
            ),
          },
          {
            id: "quantity",
            label: "Ordered / local stock",
            numeric: true,
            render: (row) => (
              <div className="space-y-2">
                {row.items.map((item) => (
                  <p key={item.id}>
                    {item.quantity} / {item.onHand}
                  </p>
                ))}
              </div>
            ),
          },
          {
            id: "price",
            label: "Unit price",
            numeric: true,
            render: (row) => (
              <div className="space-y-2">
                {row.items.map((item) => (
                  <p key={item.id}>
                    {item.currency}{" "}
                    {displayUnits(item.priceMinor, item.currency)}
                  </p>
                ))}
              </div>
            ),
          },
          {
            id: "state",
            label: "Payment / decision",
            render: (row) => (
              <div className="text-xs">
                <p>{orderPaymentLabel(row.paymentStatus, row.paymentReady)}</p>
                <p className="mt-1 font-medium capitalize">{row.decision}</p>
                {row.items.some((item) => item.needsReview) && (
                  <p className="mt-1 text-amber-900">
                    Item/payment review required
                  </p>
                )}
                {row.reason && (
                  <p className="mt-1 max-w-52 break-words text-stone-500">
                    {row.reason}
                  </p>
                )}
              </div>
            ),
          },
          {
            id: "action",
            label: "Decision",
            render: (row) => (
              <OrderDecisionControls
                order={row}
                busy={logic.loading || logic.pending}
                choose={logic.select}
              />
            ),
          },
        ]}
        footer={
          <TablePagination
            page={logic.page}
            total={logic.total}
            pageSize={20}
            change={logic.setPage}
            disabled={logic.loading || logic.pending}
          />
        }
      />

      <dialog
        ref={modal}
        aria-labelledby="order-decision-title"
        onCancel={(event) => {
          event.preventDefault();
          logic.close();
        }}
        className="m-auto w-[min(92vw,32rem)] rounded-xl border border-stone-200 bg-white p-6 backdrop:bg-black/30"
      >
        <form onSubmit={logic.submit} className="space-y-4">
          <h2 id="order-decision-title" className="text-lg font-semibold">
            {logic.selected?.decision === "rejected"
              ? "Reject order"
              : "Confirm order"}
          </h2>
          <p className="break-all font-mono text-xs">
            {logic.selected?.order.id}
          </p>
          <p className="text-sm leading-6 text-stone-500">
            {logic.selected?.decision === "rejected"
              ? "This records rejection locally. A captured payment still requires refund review in Hostinger."
              : "This allocates the ordered local stock once. Shipping and fulfillment remain separate."}
          </p>
          <label className="block text-xs">
            Decision reason
            <Input
              {...logic.form.register("reason")}
              disabled={logic.pending}
              maxLength={500}
              aria-invalid={!!logic.form.formState.errors.reason}
            />
          </label>
          {logic.form.formState.errors.reason && (
            <p role="alert" className="text-xs text-red-800">
              {logic.form.formState.errors.reason.message}
            </p>
          )}
          {logic.error && (
            <p role="alert" className="text-sm text-red-800">
              {logic.error}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={logic.close}
              disabled={logic.pending}
              className="px-3 py-2 text-sm underline"
            >
              Cancel
            </button>
            <Button
              disabled={logic.pending}
              className="rounded-lg px-4 py-2 text-sm"
            >
              {logic.pending ? "Recording…" : "Record decision"}
            </Button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
