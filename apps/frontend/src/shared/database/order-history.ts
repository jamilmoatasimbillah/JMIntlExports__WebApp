import "server-only";

import { classifyOrder, type OrderEnvironment } from "@/shared/utils/app-environment";

import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "@/shared/database/mysql";
import type { ProviderOrder } from "@/shared/api/commerce-orders.api";

type Db = Pick<PoolClient, "query">;
type Source = "provider" | "observation" | "admin" | "system" | "migration";

export async function appendOrderEvent(
  db: Db,
  storeId: string,
  orderId: string,
  event: {
    key: string;
    kind: string;
    source: Source;
    summary: string;
    actor?: string | null;
    at?: string | Date;
    details?: Record<string, unknown>;
  },
) {
  try {
  await db.query(
    `INSERT INTO order_events(store_id,order_id,event_key,kind,source,occurred_at,actor_id,summary,details)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      storeId,
      orderId,
      event.key,
      event.kind,
      event.source,
      event.at ? new Date(event.at) : new Date(),
      event.actor ?? null,
      event.summary,
      JSON.stringify(event.details ?? {}),
    ],
  );
  } catch (error) {
    if ((error as { code?: string }).code !== "ER_DUP_ENTRY") throw error;
  }
}

export async function ensureRefundFollowup(
  db: Db,
  storeId: string,
  orderId: string,
) {
  const snapshot = (
    await db.query<{
      app_environment: string;
      paid_total: string | null;
      refunded_total: string | null;
    }>(
      "SELECT app_environment,paid_total,refunded_total FROM order_snapshots WHERE store_id=$1 AND order_id=$2",
      [storeId, orderId],
    )
  ).rows[0];
  if (!snapshot) return;
  await db.query(
    "INSERT INTO order_refund_cases(store_id,order_id,revision) VALUES($1,$2,$3) ON DUPLICATE KEY UPDATE revision=revision",
    [storeId, orderId, randomUUID()],
  );
  if (snapshot.app_environment === "mixed") return;
  if (snapshot.paid_total === null || snapshot.refunded_total === null) return;
  const remaining =
    Number(snapshot.paid_total) - Number(snapshot.refunded_total);
  if (remaining <= 0) return;
  const rejected = (
    await db.query(
      "SELECT 1 FROM catalogue_order_lines WHERE store_id=$1 AND order_id=$2 AND confirmation_state='rejected' LIMIT 1",
      [storeId, orderId],
    )
  ).rowCount;
  if (!rejected) return;
  const revision = randomUUID();
  const updated = await db.query(
    `UPDATE order_refund_cases SET state='requested',requested_amount=$3,provider_refund_baseline=$5,
    reason='Refund follow-up opened from the recorded order rejection.',revision=$4,updated_at=now()
    WHERE store_id=$1 AND order_id=$2 AND state='not_requested'`,
    [
      storeId,
      orderId,
      remaining,
      revision,
      Number(snapshot.refunded_total),
    ],
  );
  if (updated.rowCount)
    await appendOrderEvent(db, storeId, orderId, {
      key: `refund-opened:${revision}`,
      kind: "refund_requested",
      source: "system",
      summary: "Refund follow-up requested for the rejected order.",
      details: {
        requestedAmount: remaining,
        reason:
          "Opened from the recorded order rejection; no refund transfer was performed.",
      },
    });
}

/** Called within the reconciliation transaction, with a PII-free allowlist. */
export async function observeOrder(
  db: Db,
  storeId: string,
  order: ProviderOrder,
  classified?: OrderEnvironment,
) {
  if (!classified) {
    const mappings = (await db.query<{checkout_reference_id: string; is_test: boolean}>("SELECT checkout_reference_id,is_test FROM catalogue_variants WHERE store_id=$1 AND checkout_reference_id IS NOT NULL", [storeId])).rows;
    classified = classifyOrder(order.items, new Map(mappings.map((row) => [row.checkout_reference_id, row.is_test])));
  }
  if (/test/i.test(order.payment_status) && classified === "production") classified = "mixed";
  const items = order.items
    .map((item) => ({
      id: item.id,
      variant_id: item.variant_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
      fulfilled_quantity: item.fulfilled_quantity ?? null,
      returned_quantity: item.returned_quantity,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const values = {
    status: order.status,
    payment: order.payment_status,
    fulfillment: order.fulfillment_status ?? null,
    total: order.total ?? null,
    paid: order.paid_total ?? null,
    refunded: order.refunded_total,
    currency: order.currency_code.toUpperCase(),
    items,
  };
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(values))
    .digest("hex");
  const old = (
    await db.query(
      "SELECT * FROM order_snapshots WHERE store_id=$1 AND order_id=$2 FOR UPDATE",
      [storeId, order.id],
    )
  ).rows[0];
  const environment = old && old.app_environment !== classified ? "mixed" : classified;
  const revision = randomUUID();
  await db.query(
    `INSERT INTO order_snapshots(store_id,order_id,revision,fingerprint,display_id,provider_status,payment_status,fulfillment_status,currency,order_total,paid_total,refunded_total,provider_created_at,observed_at,items,app_environment)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now(),$14,$15)
    ON DUPLICATE KEY UPDATE revision=CASE WHEN NOT (order_snapshots.fingerprint <=> $4) THEN $3 ELSE order_snapshots.revision END,
    fingerprint=$4,display_id=COALESCE($5,order_snapshots.display_id),provider_status=$6,payment_status=$7,fulfillment_status=$8,
    currency=$9,order_total=$10,paid_total=$11,refunded_total=$12,provider_created_at=COALESCE($13,order_snapshots.provider_created_at),observed_at=now(),items=$14,app_environment=$15`,
    [
      storeId,
      order.id,
      revision,
      fingerprint,
      order.display_id ?? null,
      values.status,
      values.payment,
      values.fulfillment,
      values.currency,
      values.total,
      values.paid,
      values.refunded,
      order.created_at ? new Date(order.created_at) : null,
      JSON.stringify(items),
      environment,
    ],
  );
  if (!old)
    await appendOrderEvent(db, storeId, order.id, {
      key: "imported",
      kind: "order_imported",
      source: "system",
      summary: "Order first imported into the admin application.",
    });
  if (order.created_at)
    await appendOrderEvent(db, storeId, order.id, {
      key: "provider-created",
      kind: "order_created",
      source: "provider",
      at: order.created_at,
      summary: "Order placed in Hostinger.",
    });
  if (old?.fingerprint !== fingerprint) {
    const prefix = `observed:${old?.revision ?? "initial"}:${fingerprint}`;
    if (!old?.fingerprint)
      await appendOrderEvent(db, storeId, order.id, {
        key: `${prefix}:snapshot`,
        kind: "provider_observed",
        source: "observation",
        summary:
          "Current Hostinger order, payment and fulfillment state observed.",
        details: {
          orderStatus: values.status,
          paymentStatus: values.payment,
          fulfillmentStatus: values.fulfillment,
          total: values.total,
          paidTotal: values.paid,
          refundedTotal: values.refunded,
        },
      });
    else {
      if (old.provider_status !== values.status)
        await appendOrderEvent(db, storeId, order.id, {
          key: `${prefix}:status`,
          kind: "provider_status_changed",
          source: "observation",
          summary: `Hostinger order status observed: ${old.provider_status} → ${values.status}.`,
        });
      if (
        old.payment_status !== values.payment ||
        (old.paid_total === null ? null : Number(old.paid_total)) !==
          values.paid ||
        (old.order_total === null ? null : Number(old.order_total)) !==
          values.total
      )
        await appendOrderEvent(db, storeId, order.id, {
          key: `${prefix}:payment`,
          kind: "payment_observed",
          source: "observation",
          summary: "Hostinger payment status or amounts changed.",
          details: {
            paymentStatus: values.payment,
            total: values.total,
            paidTotal: values.paid,
          },
        });
      if (old.fulfillment_status !== values.fulfillment)
        await appendOrderEvent(db, storeId, order.id, {
          key: `${prefix}:fulfillment`,
          kind: "fulfillment_observed",
          source: "observation",
          summary: `Hostinger fulfillment state observed: ${values.fulfillment ?? "unknown"}.`,
        });
      if (
        (old.refunded_total === null ? null : Number(old.refunded_total)) !==
        values.refunded
      )
        await appendOrderEvent(db, storeId, order.id, {
          key: `${prefix}:refund`,
          kind: "provider_refund_observed",
          source: "observation",
          summary: "Hostinger refunded amount changed.",
          details: { refundedTotal: values.refunded },
        });
      if (
        JSON.stringify(
          old.items.map((item: Record<string, unknown>) =>
            Object.entries(item).sort(),
          ),
        ) !== JSON.stringify(items.map((item) => Object.entries(item).sort()))
      )
        await appendOrderEvent(db, storeId, order.id, {
          key: `${prefix}:items`,
          kind: "items_observed",
          source: "observation",
          summary:
            "Hostinger item quantities, prices, returns or fulfillment changed.",
        });
    }
  }
  for (const fulfillment of order.fulfillments ?? []) {
    for (const [key, at, summary] of [
      [
        "created",
        fulfillment.created_at,
        "Shipment fulfillment created in Hostinger.",
      ],
      [
        "shipped",
        fulfillment.shipped_at,
        "Shipment marked shipped in Hostinger.",
      ],
      [
        "cancelled",
        fulfillment.canceled_at,
        "Shipment fulfillment cancelled in Hostinger.",
      ],
    ] as const)
      if (at)
        await appendOrderEvent(db, storeId, order.id, {
          key: `fulfillment:${fulfillment.id}:${key}:${at}`,
          kind: `shipment_${key}`,
          source: "provider",
          at,
          summary,
        });
  }
  await ensureRefundFollowup(db, storeId, order.id);
  return environment;
}
