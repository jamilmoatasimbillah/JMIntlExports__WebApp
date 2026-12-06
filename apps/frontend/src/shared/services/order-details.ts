import "server-only";

import { appEnvironment } from "@/shared/config/app-environment";

import { createHash, randomUUID } from "node:crypto";
import { getMysqlPool } from "@/shared/database/mysql";
import {
  appendOrderEvent,
  observeOrder,
} from "@/shared/database/order-history";
import {
  catalogueSyncDependencies,
  configuredStore,
  reconcileCatalogueOrders,
  withCatalogueStoreLock,
} from "@/shared/services/catalogue-sync";
import { reviewedOrder } from "@/shared/services/order-confirmation";
import {
  refundUpdateSchema,
  type OrderDetails,
  type RefundCase,
  type RefundUpdate,
} from "@/shared/types/order-details";
import { refundChangeError } from "@/shared/utils/refund-workflow";
import { toMinorUnits } from "@/shared/utils/admin-catalogue";
import { AdminError } from "@/shared/utils/admin-error";
import type { ProviderOrder } from "@/shared/api/commerce-orders.api";

const numberOrNull = (value: unknown) =>
  value === null || value === undefined ? null : Number(value);
export function refundCase(row: Record<string, unknown>): RefundCase {
  return {
    revision: String(row.revision),
    state: row.state as RefundCase["state"],
    requestedAmount: numberOrNull(row.requested_amount),
    recordedAmount: Number(row.recorded_amount),
    providerRefundBaseline: Number(row.provider_refund_baseline),
    reference: row.reference as string | null,
    reason: row.reason as string | null,
    updatedAt: new Date(row.updated_at as string).toISOString(),
  };
}

export async function orderDetails(
  id: string,
  page = 1,
  refresh = true,
): Promise<OrderDetails> {
  const pool = getMysqlPool();
  const storeId = configuredStore();
  let live: ProviderOrder | undefined;
  let refreshError = "";
  if (refresh) {
    try {
      await withCatalogueStoreLock(async (client, selectedStore) => {
        const orders = await catalogueSyncDependencies.orders().all();
        await reconcileCatalogueOrders(client, selectedStore, orders);
        live = orders.find((order) => order.id === id);
        if (!live)
          throw new AdminError(
            "The provider did not return this order. Cached details are shown.",
          );
      });
    } catch {
      refreshError =
        "Hostinger could not refresh this order. Cached operational details are shown; customer details are unavailable. Refresh before updating refund progress.";
    }
  }
  const snapshot = (
    await pool.query(
      "SELECT * FROM order_snapshots WHERE store_id=$1 AND order_id=$2",
      [storeId, id],
    )
  ).rows[0];
  if (!snapshot || (snapshot.app_environment !== appEnvironment() && snapshot.app_environment !== "mixed"))
    throw new AdminError(
      "Order not found in this store's imported catalogue orders.",
    );
  const refund = (
    await pool.query(
      "SELECT * FROM order_refund_cases WHERE store_id=$1 AND order_id=$2",
      [storeId, id],
    )
  ).rows[0];
  const total = Number(
    (
      await pool.query(
        "SELECT count(*) AS count FROM order_events WHERE store_id=$1 AND order_id=$2",
        [storeId, id],
      )
    ).rows[0].count,
  );
  const currentPage = Math.min(
    Math.max(1, page),
    Math.max(1, Math.ceil(total / 25)),
  );
  const events = (
    await pool.query(
      `SELECT e.*,a.email AS actor FROM order_events e LEFT JOIN admin_accounts a ON a.id=e.actor_id
    WHERE e.store_id=$1 AND e.order_id=$2 ORDER BY e.occurred_at DESC,e.sequence DESC LIMIT 25 OFFSET $3`,
      [storeId, id, (currentPage - 1) * 25],
    )
  ).rows;
  const addressLines = (address: ProviderOrder["shipping_address"]) =>
    address
      ? [
          address.name,
          address.company,
          address.address_1,
          address.address_2,
          address.city,
          address.province_code,
          address.postal_code,
          address.country_code,
        ].filter((value): value is string => !!value)
      : [];
  const review = await reviewedOrder(id);
  const items = (live?.items ?? snapshot.items).map(
    (item: ProviderOrder["items"][number]) => {
      const local = review?.items.find((row) => row.id === item.id);
      return {
        id: item.id,
        title:
          item.title ??
          (local ? `${local.product} — ${local.label}` : "Order item"),
        sku: item.sku ?? local?.sku ?? null,
        quantity: item.quantity,
        unitPrice: Number(item.unit_price),
        fulfilled: item.fulfilled_quantity ?? null,
        returned: item.returned_quantity ?? 0,
        localStock: local?.onHand ?? null,
      };
    },
  );
  return {
    id,
    environment: snapshot.app_environment,
    displayId: numberOrNull(snapshot.display_id),
    status: snapshot.provider_status,
    paymentStatus: snapshot.payment_status,
    fulfillmentStatus: snapshot.fulfillment_status,
    currency: snapshot.currency,
    total: numberOrNull(snapshot.order_total),
    paidTotal: numberOrNull(snapshot.paid_total),
    providerRefundedTotal: numberOrNull(snapshot.refunded_total),
    placedAt: snapshot.provider_created_at
      ? new Date(snapshot.provider_created_at).toISOString()
      : null,
    importedAt: new Date(snapshot.imported_at).toISOString(),
    observedAt: snapshot.observed_at
      ? new Date(snapshot.observed_at).toISOString()
      : null,
    items,
    review,
    refund: refundCase(refund),
    events: events.map((event) => ({
      id: String(event.sequence),
      kind: event.kind,
      source: event.source,
      occurredAt: new Date(event.occurred_at).toISOString(),
      recordedAt: new Date(event.recorded_at).toISOString(),
      actor: event.actor,
      summary: event.summary,
      details: event.details,
    })),
    timelinePage: currentPage,
    timelineTotal: total,
    refreshError,
    customer: live
      ? {
          email: live.customer_email ?? null,
          shipping: addressLines(live.shipping_address),
          billing: addressLines(live.billing_address),
          phone:
            live.shipping_address?.phone ?? live.billing_address?.phone ?? null,
        }
      : null,
    breakdown: live
      ? {
          subtotal: live.subtotal ?? null,
          discount: live.discount_total ?? null,
          tax: live.tax_total ?? null,
          shipping: live.shipping_total ?? null,
        }
      : null,
  };
}

export async function updateRefundProgress(input: RefundUpdate, actor: string) {
  const values = refundUpdateSchema.parse(input);
  await withCatalogueStoreLock(async (client, storeId) => {
    const known = (
      await client.query(
        `SELECT 1 FROM order_snapshots WHERE store_id=$1 AND order_id=$2 AND app_environment='${appEnvironment()}'`,
        [storeId, values.orderId],
      )
    ).rowCount;
    if (!known) throw new AdminError("Order not found in this store.");
    const hash = createHash("sha256")
      .update(JSON.stringify(values))
      .digest("hex");
    // Replays return current progress without requiring another provider call.
    const prior = (
      await client.query(
        "SELECT * FROM order_refund_requests WHERE request_id=$1",
        [values.requestId],
      )
    ).rows[0];
    if (prior) {
      if (
        prior.store_id !== storeId ||
        prior.order_id !== values.orderId ||
        prior.input_hash !== hash
      )
        throw new AdminError(
          "This request reference was already used for a different refund update.",
        );
      return;
    }
    const order = await catalogueSyncDependencies.orders().one(values.orderId);
    await client.query("BEGIN");
    try {
      const environment = await observeOrder(client, storeId, order);
      if (environment !== appEnvironment()) throw new AdminError("Mixed or cross-environment refunds are held for review.");
      const current = (
        await client.query(
          "SELECT * FROM order_refund_cases WHERE store_id=$1 AND order_id=$2 FOR UPDATE",
          [storeId, values.orderId],
        )
      ).rows[0];
      if (current.revision !== values.revision)
        throw new AdminError(
          "Refund progress changed. Reload and review before updating it.",
        );
      if (order.currency_code.toUpperCase() !== values.currency)
        throw new AdminError(
          "Order currency changed. Reload before entering refund amounts.",
        );
      if (order.paid_total === undefined)
        throw new AdminError(
          "Hostinger has not provided a known paid amount. Review payment before recording a refund.",
        );
      const target = toMinorUnits(values.requestedAmount, values.currency);
      const amount = toMinorUnits(values.recordedAmount, values.currency);
      const baseline =
        current.state === "not_requested"
          ? order.refunded_total
          : Number(current.provider_refund_baseline);
      const invalid = refundChangeError({
        from: current.state,
        to: values.state,
        oldTarget: numberOrNull(current.requested_amount),
        oldAmount: Number(current.recorded_amount),
        target,
        amount,
        maximum: order.paid_total - baseline,
        reference: values.reference,
      });
      if (invalid) throw new AdminError(invalid);
      const revision = randomUUID();
      await client.query(
        `UPDATE order_refund_cases SET revision=$3,state=$4,requested_amount=$5,recorded_amount=$6,reference=$7,reason=$8,
        updated_by=$9,updated_at=now(),provider_refund_baseline=$10 WHERE store_id=$1 AND order_id=$2`,
        [
          storeId,
          values.orderId,
          revision,
          values.state,
          target,
          amount,
          values.reference || null,
          values.reason,
          actor,
          baseline,
        ],
      );
      await appendOrderEvent(client, storeId, values.orderId, {
        key: `refund-update:${values.requestId}`,
        kind: "refund_progress",
        source: "admin",
        actor,
        summary: "Admin updated external refund follow-up.",
        details: {
          from: current.state,
          to: values.state,
          requestedAmount: target,
          recordedAmount: amount,
          reference: values.reference || null,
          reason: values.reason,
          providerRefundedTotal: order.refunded_total,
        },
      });
      await client.query(
        "INSERT INTO order_refund_requests(request_id,store_id,order_id,input_hash,result_revision) VALUES($1,$2,$3,$4,$5)",
        [values.requestId, storeId, values.orderId, hash, revision],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
  return orderDetails(values.orderId, 1, false);
}
