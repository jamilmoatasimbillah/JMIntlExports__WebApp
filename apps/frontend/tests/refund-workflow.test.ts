import assert from "node:assert/strict";
import { test } from "node:test";

import { refundChangeError } from "@/shared/utils/refund-workflow";

test("refund follow-up validates amounts, evidence and retry/cancellation transitions without transferring money", () => {
  const input = {
    from: "processing" as const,
    to: "partially_refunded" as const,
    oldTarget: 10000,
    oldAmount: 0,
    target: 10000,
    amount: 2500,
    maximum: 10000,
    reference: "bank-reference",
  };
  assert.equal(refundChangeError(input), null);
  assert.match(refundChangeError({ ...input, reference: "" })!, /reference/);
  assert.match(refundChangeError({ ...input, target: 10001 })!, /exceeds/);
  assert.match(refundChangeError({ ...input, amount: 10000 })!, /partial/);
  assert.match(
    refundChangeError({ ...input, oldAmount: 5000 })!,
    /must not decrease/,
  );
  assert.match(refundChangeError({ ...input, to: "refunded" })!, /must cover/);
  assert.equal(refundChangeError({ ...input, to: "failed", amount: 0 }), null);
  assert.equal(
    refundChangeError({
      ...input,
      from: "failed",
      to: "processing",
      amount: 0,
    }),
    null,
  );
  assert.equal(
    refundChangeError({ ...input, to: "cancelled", amount: 0 }),
    null,
  );
  assert.equal(
    refundChangeError({
      ...input,
      from: "cancelled",
      to: "requested",
      amount: 0,
    }),
    null,
  );
  assert.match(
    refundChangeError({ ...input, to: "processing" })!,
    /next refund step/,
  );
  assert.match(
    refundChangeError({
      ...input,
      from: "refunded",
      to: "requested",
      amount: 10000,
      oldAmount: 10000,
    })!,
    /increase/,
  );
  assert.equal(
    refundChangeError({
      ...input,
      from: "refunded",
      to: "requested",
      oldTarget: 5000,
      oldAmount: 5000,
      amount: 5000,
    }),
    null,
  );
});
