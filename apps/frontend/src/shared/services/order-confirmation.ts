import "server-only";

import { appEnvironment, isTestApp } from "@/shared/config/app-environment";
import type { OrderEnvironment } from "@/shared/utils/app-environment";

import { createHash } from "node:crypto";
import type { PoolClient } from "@/shared/database/mysql";

import { getMysqlPool } from "@/shared/database/mysql";
import { postInventoryMovement, variantRow } from "@/shared/database/catalogue";
import {
  catalogueSyncDependencies,
  configuredStore,
  reconcileCatalogueOrders,
  withCatalogueStoreLock,
} from "@/shared/services/catalogue-sync";
import {
  appendOrderEvent,
  ensureRefundFollowup,
} from "@/shared/database/order-history";
import { orderPaymentReady } from "@/shared/utils/order-payment";
import { AdminError } from "@/shared/utils/admin-error";
import type { CatalogueVariant } from "@/shared/types/catalogue";
import type { ReviewOrder } from "@/shared/types/order-confirmation";

type Row = {
  app_environment: OrderEnvironment;
  order_id: string;
  line_id: string;
  variant_id: string;
  quantity: number;
  unit_price: string;
  currency: string;
  payment_status: string;
  payment_ready: boolean;
  provider_order_total: string | null;
  provider_paid_total: string | null;
  order_status: string;
  confirmation_state: ReviewOrder["decision"];
  decision_reason: string | null;
  imported_at: Date;
  needs_review: boolean;
  on_hand: number;
  revision: string;
  name: string;
  label: string;
  sku: string;
  applied: boolean;
  checkout_reference_id: string | null;
};

async function reviewRows(
  storeId: string,
  orderId?: string,
  db: Pick<PoolClient, "query"> = getMysqlPool(),
) {
  return (
    await db.query<Row>(
      `SELECT l.*,s.app_environment,v.on_hand,v.revision,v.checkout_reference_id,p.name,v.label,v.sku FROM catalogue_order_lines l
     JOIN order_snapshots s ON s.store_id=l.store_id AND s.order_id=l.order_id
     JOIN catalogue_variants v ON v.id=l.variant_id JOIN catalogue_products p ON p.id=v.product_id
     WHERE p.is_test=${isTestApp() ? 1 : 0} AND (s.app_environment='${appEnvironment()}' OR s.app_environment='mixed') AND l.store_id=$1 AND v.checkout_policy='admin_confirmation' AND NOT l.baseline
       AND ($2 IS NULL OR l.order_id=$2)
     ORDER BY l.imported_at DESC,l.order_id,l.line_id`,
      [storeId, orderId ?? null],
    )
  ).rows;
}

function groupOrders(rows: Row[]): ReviewOrder[] {
  const groups = new Map<string, Row[]>();
  for (const row of rows)
    groups.set(row.order_id, [...(groups.get(row.order_id) ?? []), row]);
  return [...groups].map(([id, lines]) => ({
    id,
    environment: lines[0].app_environment,
    revision: createHash("sha256")
      .update(
        JSON.stringify(
          lines.map((row) => [
            row.app_environment,
            row.line_id,
            row.quantity,
            row.unit_price,
            row.currency,
            row.payment_status,
            row.payment_ready,
            row.provider_order_total,
            row.provider_paid_total,
            row.order_status,
            row.confirmation_state,
            row.needs_review,
            row.on_hand,
            row.revision,
          ]),
        ),
      )
      .digest("hex"),
    importedAt: new Date(lines[0].imported_at).toISOString(),
    paymentStatus: lines.every((row) => row.payment_status === "captured")
      ? "captured"
      : lines[0].payment_status,
    paymentReady: lines.every((row) => row.payment_ready),
    decision: lines.every((row) => row.confirmation_state === "confirmed")
      ? "confirmed"
      : lines.every((row) => row.confirmation_state === "rejected")
        ? "rejected"
        : "pending",
    reason: lines.find((row) => row.decision_reason)?.decision_reason ?? null,
    items: lines.map((row) => ({
      id: row.line_id,
      variantId: row.variant_id,
      product: row.name,
      label: row.label,
      sku: row.sku,
      quantity: row.quantity,
      priceMinor: Number(row.unit_price),
      currency: row.currency,
      onHand: row.on_hand,
      needsReview: row.needs_review,
    })),
  }));
}

export async function paidOrdersQueue(refresh = true) {
  if (refresh)
    await withCatalogueStoreLock(async (client, storeId) => {
      await reconcileCatalogueOrders(
        client,
        storeId,
        await catalogueSyncDependencies.orders().all(),
      );
    });
  return groupOrders(await reviewRows(configuredStore()));
}

export async function decidePaidOrder(
  id: string,
  expected: string,
  decision: "confirmed" | "rejected",
  reason: string,
  actor: string,
) {
  return withCatalogueStoreLock(async (client, storeId) => {
    const orders = await catalogueSyncDependencies.orders().all();
    const remote = orders.find((order) => order.id === id);
    if (
      !remote ||
      !orderPaymentReady(remote) ||
      remote.refunded_total ||
      /refund|cancel|fail/i.test(remote.status) ||
      remote.items.some((item) => item.returned_quantity)
    )
      throw new AdminError(
        "This order needs payment, cancellation or return review in Hostinger before a decision.",
      );
    await reconcileCatalogueOrders(client, storeId, orders);
    await client.query("BEGIN");
    try {
      // Use the same product-before-variant ordering as inventory/detail writes.
      await client.query(
        `SELECT p.id FROM catalogue_products p WHERE p.id IN (
        SELECT v.product_id FROM catalogue_variants v JOIN catalogue_order_lines l ON l.variant_id=v.id WHERE l.store_id=$1 AND l.order_id=$2
      ) ORDER BY p.id FOR UPDATE`,
        [storeId, id],
      );
      await client.query(
        `SELECT v.id FROM catalogue_variants v JOIN catalogue_order_lines l ON l.variant_id=v.id
        WHERE l.store_id=$1 AND l.order_id=$2 ORDER BY v.id,l.line_id FOR UPDATE`,
        [storeId, id],
      );
      const rows = await reviewRows(storeId, id, client);
      const current = groupOrders(rows)[0];
      if (current?.environment === "mixed" || (current && current.environment !== appEnvironment())) throw new AdminError("Mixed or cross-environment orders are held for review. No stock or decision was changed.");
      if (
        !current ||
        remote.items.length !== rows.length ||
        remote.items.some(
          (item) => !rows.some((row) => row.line_id === item.id),
        )
      )
        throw new AdminError(
          "This order contains unsupported or historical items. Review the complete order in Hostinger.",
        );
      if (
        remote.items.some((item) => {
          const row = rows.find((row) => row.line_id === item.id)!;
          return (
            item.variant_id !== row.checkout_reference_id ||
            item.quantity !== row.quantity ||
            item.unit_price !== Number(row.unit_price) ||
            remote.currency_code.toUpperCase() !== row.currency
          );
        })
      )
        throw new AdminError(
          "Order items changed after import. Review the exact quantities and prices in Hostinger before deciding.",
        );
      if (rows.every((row) => row.confirmation_state === decision)) {
        await client.query("COMMIT");
        return current;
      }
      if (rows.some((row) => row.confirmation_state !== "pending"))
        throw new AdminError(
          "An order decision is already recorded. Reload its current status.",
        );
      if (current.revision !== expected)
        throw new AdminError(
          "Order or inventory changed. Reload and review before deciding.",
        );
      if (decision === "confirmed") {
        if (rows.some((row) => row.needs_review || row.applied))
          throw new AdminError(
            "Resolve this order's item, price or payment review before confirmation.",
          );
        const required = new Map<string, number>();
        for (const row of rows)
          required.set(
            row.variant_id,
            (required.get(row.variant_id) ?? 0) + row.quantity,
          );
        for (const row of rows)
          if (row.on_hand < required.get(row.variant_id)!)
            throw new AdminError(
              "Insufficient local stock to confirm this order. Receive stock or leave it pending.",
            );
        for (const row of rows) {
          const variant = variantRow(
            (
              await client.query<CatalogueVariant>(
                "SELECT * FROM catalogue_variants WHERE id=$1",
                [row.variant_id],
              )
            ).rows[0],
          );
          await postInventoryMovement(
            client,
            variant,
            -row.quantity,
            `Admin confirmed order ${id}: ${reason}`,
            `sale:${storeId}:${id}:${row.line_id}`,
            actor,
          );
          if (variant.remote_manages_inventory !== false) {
            if (
              variant.remote_quantity === null ||
              variant.remote_quantity < row.quantity
            )
              throw new AdminError(
                "The tracked provider baseline needs review before stock allocation.",
              );
            await client.query(
              "UPDATE catalogue_variants SET remote_quantity=remote_quantity-$2 WHERE id=$1",
              [variant.id, row.quantity],
            );
          }
          await client.query(
            "UPDATE catalogue_variants SET sync_state=CASE WHEN sync_state IN ('review','uncertain') THEN sync_state ELSE 'pending' END WHERE id=$1",
            [row.variant_id],
          );
        }
        await client.query(
          `UPDATE catalogue_products SET automation_state='pending',automation_error=NULL,updated_at=CURRENT_TIMESTAMP(6)
          WHERE id IN (SELECT v.product_id FROM catalogue_variants v JOIN catalogue_order_lines l ON l.variant_id=v.id WHERE l.store_id=$1 AND l.order_id=$2)`,
          [storeId, id],
        );
      }
      await client.query(
        `UPDATE catalogue_order_lines SET confirmation_state=$3,decision_reason=$4,decision_by=$5,decided_at=now(),applied=applied OR $6
        WHERE store_id=$1 AND order_id=$2 AND NOT baseline`,
        [storeId, id, decision, reason, actor, decision === "confirmed"],
      );
      await appendOrderEvent(client, storeId, id, {
        key: `decision:${decision}`,
        kind: `order_${decision}`,
        source: "admin",
        actor,
        summary:
          decision === "confirmed"
            ? "Order confirmed by admin."
            : "Order rejected by admin.",
        details: { reason },
      });
      if (decision === "confirmed")
        await appendOrderEvent(client, storeId, id, {
          key: "admin-inventory-allocation",
          kind: "inventory_allocated",
          source: "admin",
          actor,
          summary: "Local stock allocated for the confirmed order.",
          details: {
            reason,
            items: rows.map((row) => ({
              variantId: row.variant_id,
              quantity: row.quantity,
            })),
          },
        });
      await ensureRefundFollowup(client, storeId, id);
      const result = groupOrders(await reviewRows(storeId, id, client))[0];
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function reviewedOrder(
  id: string,
  db?: Pick<PoolClient, "query">,
) {
  return groupOrders(await reviewRows(configuredStore(), id, db))[0] ?? null;
}
