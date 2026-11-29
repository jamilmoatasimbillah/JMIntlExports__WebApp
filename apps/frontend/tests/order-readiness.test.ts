import assert from "node:assert/strict";
import { test } from "node:test";

import {
  orderPaymentReady,
  orderPaymentLabel,
} from "@/shared/utils/order-payment";
import { checkoutActionState } from "@/shared/utils/storefront";

test("order settlement accepts fully covered not-required payments without assuming unpaid orders are settled", () => {
  assert.equal(
    orderPaymentReady({
      payment_status: "not_required",
      total: 200000,
      paid_total: 200000,
    }),
    true,
  );
  assert.equal(
    orderPaymentReady({
      payment_status: "not_required",
      total: 0,
      paid_total: 0,
    }),
    true,
  );
  assert.equal(
    orderPaymentReady({
      payment_status: "not_required",
      total: 200000,
      paid_total: 0,
    }),
    false,
  );
  assert.equal(
    orderPaymentReady({
      payment_status: "not_required",
      total: 200000,
      paid_total: 199999,
    }),
    false,
  );
  assert.equal(orderPaymentReady({ payment_status: "not_required" }), false);
  assert.equal(
    orderPaymentReady({ payment_status: "not_required", paid_total: 200000 }),
    false,
  );
  assert.equal(
    orderPaymentReady({
      payment_status: "pending",
      total: 200000,
      paid_total: 200000,
    }),
    false,
  );
  assert.equal(
    orderPaymentReady({
      payment_status: "refunded",
      total: 200000,
      paid_total: 200000,
    }),
    false,
  );
  assert.equal(orderPaymentReady({ payment_status: "captured" }), true);
  assert.equal(
    orderPaymentReady({
      payment_status: "captured",
      total: 200000,
      paid_total: 0,
    }),
    false,
  );
  assert.equal(
    orderPaymentReady({
      payment_status: "not_required",
      total: -1,
      paid_total: 1,
    }),
    false,
  );
  assert.equal(
    orderPaymentLabel("not_required", true),
    "No payment outstanding",
  );
});

test("checkout action labels distinguish selection, quantity, checking, failure and readiness", () => {
  const base = {
    selected: true,
    validQuantity: true,
    checking: false,
    available: true,
    checkoutEnabled: true,
    busy: false,
  };
  assert.deepEqual(
    checkoutActionState({ ...base, selected: false, available: false }),
    { label: "Choose a variant", disabled: true },
  );
  assert.deepEqual(checkoutActionState({ ...base, validQuantity: false }), {
    label: "Enter a valid quantity",
    disabled: true,
  });
  assert.deepEqual(
    checkoutActionState({ ...base, checking: true, available: false }),
    { label: "Checking checkout…", disabled: true },
  );
  assert.deepEqual(checkoutActionState({ ...base, available: false }), {
    label: "Checkout unavailable",
    disabled: true,
  });
  assert.deepEqual(checkoutActionState(base), {
    label: "Buy now",
    disabled: false,
  });
  assert.deepEqual(checkoutActionState({ ...base, busy: true }), {
    label: "Opening checkout…",
    disabled: true,
  });
});
