"use server";

import { z } from "zod";

import { assertSameOrigin, requireAdmin } from "@/shared/auth/session";
import {
  paidOrdersQueue,
  decidePaidOrder,
} from "@/shared/services/order-confirmation";
import {
  orderDetails,
  updateRefundProgress,
} from "@/shared/services/order-details";
import { refundUpdateSchema } from "@/shared/types/order-details";
import { identifierSchema, type ActionResult } from "@/shared/types/admin";
import { AdminError } from "@/shared/utils/admin-error";

async function result<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof AdminError
          ? error.message
          : "Orders could not be confirmed. Reload before retrying.",
    };
  }
}

export async function paidOrdersAction() {
  return result(async () => {
    await requireAdmin();
    return paidOrdersQueue();
  });
}

export async function decidePaidOrderAction(input: unknown) {
  return result(async () => {
    await assertSameOrigin();
    const admin = await requireAdmin();
    const values = z
      .object({
        id: identifierSchema,
        revision: z.string().regex(/^[a-f0-9]{64}$/),
        decision: z.enum(["confirmed", "rejected"]),
        reason: z.string().trim().min(1).max(500),
      })
      .parse(input);
    return decidePaidOrder(
      values.id,
      values.revision,
      values.decision,
      values.reason,
      admin.id,
    );
  });
}

export async function orderDetailsAction(id: string, page = 1) {
  return result(async () => {
    await requireAdmin();
    return orderDetails(
      identifierSchema.parse(id),
      z.number().int().min(1).max(100000).parse(page),
    );
  });
}

export async function updateRefundAction(input: unknown) {
  return result(async () => {
    await assertSameOrigin();
    const admin = await requireAdmin();
    return updateRefundProgress(refundUpdateSchema.parse(input), admin.id);
  });
}
