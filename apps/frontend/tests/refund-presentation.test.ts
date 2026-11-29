import assert from "node:assert/strict";
import { test } from "node:test";
import { refundPresentation } from "@/shared/utils/refund-presentation";
import { orderDetailsFixture as order } from "./fixtures/order-details";
import type { RefundState } from "@/shared/types/order-details";

test("refund visibility follows work and evidence without opening cases", () => {
  assert.equal(refundPresentation(order).mode, "hidden");
  assert.equal(refundPresentation(order).canEdit, true);
  const unpaid = { ...order, paidTotal: 0 };
  assert.equal(refundPresentation(unpaid).mode, "hidden");
  assert.equal(refundPresentation(unpaid).canEdit, false);
  const rejected = {
    ...order,
    review: { ...order.review!, decision: "rejected" as const },
  };
  assert.equal(refundPresentation(rejected).mode, "attention");
  assert.equal(
    refundPresentation({ ...rejected, paidTotal: null }).title,
    "Review payment details",
  );
  assert.equal(
    refundPresentation({ ...rejected, providerRefundedTotal: null }).canEdit,
    false,
  );

  for (const state of [
    "requested",
    "processing",
    "partially_refunded",
    "failed",
  ] as RefundState[]) {
    const active = {
      ...order,
      refund: { ...order.refund, state, requestedAmount: 200000 },
    };
    assert.equal(refundPresentation(active).mode, "attention", state);
    assert.equal(refundPresentation(active).canEdit, true, state);
    assert.equal(
      refundPresentation({ ...active, refreshError: "offline" }).canEdit,
      false,
    );
    assert.equal(
      refundPresentation({ ...active, refreshError: "offline" }).mode,
      "attention",
    );
  }
  for (const state of ["refunded", "cancelled"] as RefundState[]) {
    const terminal = {
      ...rejected,
      refund: {
        ...order.refund,
        state,
        requestedAmount: 200000,
        recordedAmount: state === "refunded" ? 200000 : 0,
      },
    };
    assert.equal(
      refundPresentation(terminal).mode,
      "history",
      "rejection must not reopen terminal work",
    );
  }
  const terminalUnknown = {
    ...order,
    paidTotal: null,
    review: { ...order.review!, decision: "rejected" as const },
    refund: {
      ...order.refund,
      state: "refunded" as const,
      requestedAmount: 200000,
      recordedAmount: 200000,
    },
  };
  assert.equal(
    refundPresentation(terminalUnknown).mode,
    "history",
    "unknown amounts must not expand a terminal case",
  );
  const partial = {
    ...order,
    refund: {
      ...order.refund,
      state: "partially_refunded" as const,
      requestedAmount: 100000,
      recordedAmount: 25000,
    },
  };
  assert.equal(refundPresentation(partial).remainingToRecord, 75000);
  assert.equal(refundPresentation(partial).remainingPaid, 200000);
  assert.equal(refundPresentation(partial).discrepancy, true);
  assert.equal(
    refundPresentation({ ...partial, providerRefundedTotal: 25000 })
      .discrepancy,
    false,
  );
  const providerOnly = { ...order, providerRefundedTotal: 50000 };
  assert.equal(refundPresentation(providerOnly).mode, "history");
  assert.equal(
    refundPresentation(providerOnly).title,
    "Hostinger-reported refund",
  );
  assert.equal(
    refundPresentation({ ...providerOnly, providerRefundedTotal: 200000 })
      .canEdit,
    false,
  );
  const baseline = {
    ...partial,
    providerRefundedTotal: 75000,
    refund: { ...partial.refund, providerRefundBaseline: 50000 },
  };
  assert.equal(
    refundPresentation(baseline).discrepancy,
    false,
    "compare evidence within the case, excluding prior refunds",
  );
  assert.equal(
    order.refund.state,
    "not_requested",
    "presentation must not mutate fixtures",
  );
});
