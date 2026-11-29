"use client";

import Link from "next/link";
import { useRef } from "react";
import { useOrderDetails } from "@/features/admin/order-details-useLogic";
import { RefundEditor } from "@/features/admin/components/RefundEditor";
import { OrderDetailsContent } from "@/features/admin/components/OrderDetailsContent";

export function OrderDetails({ id }: { id: string }) {
  const logic = useOrderDetails(id);
  const opener = useRef<HTMLElement | null>(null);
  const open = () => {
    opener.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    logic.openRefund();
  };

  return (
    <main className="min-w-0 space-y-5">
      <Link
        href="/admin/orders"
        className="inline-block min-h-8 text-sm text-stone-600 underline"
      >
        ← Orders
      </Link>
      {logic.loading && !logic.details && (
        <p role="status" className="text-sm text-stone-600">
          Loading order details…
        </p>
      )}
      {logic.error && !logic.editorOpen && (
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
      {logic.details && (
        <>
          <OrderDetailsContent
            details={logic.details}
            busy={logic.loading || logic.pending}
            refreshFailed={logic.refreshFailed}
            refresh={() => void logic.refresh()}
            openRefund={open}
            page={(page) => void logic.page(page)}
          />
          <RefundEditor
            details={logic.details}
            form={logic.form}
            open={logic.editorOpen}
            pending={logic.pending}
            loading={logic.loading}
            stale={logic.refundStale}
            refreshFailed={logic.refreshFailed}
            error={logic.error}
            close={logic.closeRefund}
            submit={(event) => {
              void logic.submit(event);
            }}
            reload={logic.resetRefund}
            afterClose={() => {
              if (opener.current?.isConnected) opener.current.focus();
              else if (document.getElementById("refund-history"))
                document.getElementById("refund-history")?.focus();
              else document.getElementById("order-details-heading")?.focus();
            }}
          />
        </>
      )}
    </main>
  );
}
