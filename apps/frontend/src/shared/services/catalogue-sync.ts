import "server-only";

import { isTestApp, assertEnvironment } from "@/shared/config/app-environment";
import { classifyOrder } from "@/shared/utils/app-environment";

import { randomUUID, createHash } from "node:crypto";
import type { PoolClient } from "@/shared/database/mysql";

import { getMysqlPool } from "@/shared/database/mysql";
import {
  catalogueProduct,
  postInventoryMovement,
  variantRow,
} from "@/shared/database/catalogue";
import { getAdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import {
  getCommerceOrdersApi,
  type ProviderOrder,
} from "@/shared/api/commerce-orders.api";
import { observeOrder } from "@/shared/database/order-history";
import { orderPaymentReady } from "@/shared/utils/order-payment";
import { AdminError } from "@/shared/utils/admin-error";
import { ApiConnectionError } from "@/shared/api/_base.api";
import type { CatalogueVariant } from "@/shared/types/catalogue";

export const catalogueSyncDependencies = {
  catalogue: getAdminCatalogueApi,
  orders: getCommerceOrdersApi,
};
export function configuredStore() {
  const storeId = process.env.HOSTINGER_STORE_ID?.trim();
  if (!storeId)
    throw new AdminError(
      "Configure the Hostinger store before automatic synchronization or ordering.",
    );
  return storeId;
}

export async function withCatalogueStoreLock<T>(
  work: (client: PoolClient, storeId: string) => Promise<T>,
) {
  const storeId = configuredStore();
  const client = await getMysqlPool().connect();
  let locked = false;
  try {
    locked = (
      await client.query<{ locked: boolean }>(
        "SELECT GET_LOCK(SHA2(CONCAT('jm:66:', $1),256),0) AS locked",
        [storeId],
      )
    ).rows[0].locked;
    if (!locked)
      throw new AdminError("The store is synchronizing. Retry shortly.");
    return await work(client, storeId);
  } finally {
    try {
      if (locked)
        await client.query(
          "SELECT RELEASE_LOCK(SHA2(CONCAT('jm:66:', $1),256))",
          [storeId],
        );
      client.release();
    } catch {
      client.release(true);
    }
  }
}

function lineSignature(
  order: ProviderOrder,
  line: ProviderOrder["items"][number],
) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        order.id,
        order.status,
        order.payment_status,
        order.currency_code,
        order.refunded_total,
        order.total ?? null,
        order.paid_total ?? null,
        line.id,
        line.quantity,
        line.unit_price,
        line.returned_quantity,
      ]),
    )
    .digest("hex");
}

function orderNeedsReview(order: ProviderOrder, returned: number) {
  return (
    !orderPaymentReady(order) ||
    /cancel|refund/i.test(order.status) ||
    order.refunded_total > 0 ||
    returned > 0
  );
}

export async function reconcileCatalogueOrders(
  client: PoolClient,
  storeId: string,
  orders: ProviderOrder[],
) {
  // Fetch/validate the complete bounded provider response before starting this transaction.
  await client.query("BEGIN");
  try {
    const allVariants = (
      await client.query<CatalogueVariant>(
        "SELECT * FROM catalogue_variants WHERE store_id=$1 AND checkout_reference_id IS NOT NULL ORDER BY id FOR UPDATE",
        [storeId],
      )
    ).rows;
    const variants = allVariants.filter((variant) => variant.is_test === isTestApp());
    const mappings = new Map(allVariants.map((variant) => [variant.checkout_reference_id!, variant.is_test]));
    const environments = new Map<string, string>();
    const mapped = new Set(
      variants.map((variant) => variant.checkout_reference_id),
    );
    for (const order of orders)
      if (
        order.items.some(
          (item) => item.variant_id && mapped.has(item.variant_id),
        )
      )
        environments.set(order.id, await observeOrder(client, storeId, order, classifyOrder(order.items, mappings)));
    for (const initial of variants) {
      for (const order of orders)
        for (const line of order.items.filter(
          (item) => item.variant_id === initial.checkout_reference_id,
        )) {
          const previous = (
            await client.query(
              "SELECT * FROM catalogue_order_lines WHERE store_id=$1 AND order_id=$2 AND line_id=$3",
              [storeId, order.id, line.id],
            )
          ).rows[0];
          const currency = (
            await client.query(
              "SELECT currency FROM catalogue_products WHERE id=$1",
              [initial.product_id],
            )
          ).rows[0].currency;
          const scopeMismatch = environments.get(order.id) !== (initial.is_test ? "test" : "production");
          let review =
            orderNeedsReview(order, line.returned_quantity) ||
            order.currency_code.toUpperCase() !== currency;
          if (
            previous &&
            (previous.quantity !== line.quantity ||
              Number(previous.unit_price) !== line.unit_price ||
              previous.currency !== order.currency_code.toUpperCase())
          )
            review = true;
          if (!scopeMismatch && previous?.review_signature === lineSignature(order, line))
            review = false;
          if (
            !previous &&
            !review &&
            line.unit_price !== Number(initial.price_minor)
          )
            review = true;
          review = review || scopeMismatch;
          const current = (
            await client.query<CatalogueVariant>(
              "SELECT * FROM catalogue_variants WHERE id=$1",
              [initial.id],
            )
          ).rows[0];
          const shouldApply =
            !review &&
            !previous?.baseline &&
            !previous?.applied &&
            (initial.checkout_policy !== "admin_confirmation" ||
              previous?.confirmation_state === "confirmed");
          if (
            shouldApply &&
            (current.on_hand < line.quantity ||
              (current.remote_manages_inventory !== false &&
                (current.remote_quantity === null ||
                  current.remote_quantity < line.quantity)))
          )
            review = true;
          if (
            shouldApply &&
            !review &&
            previous?.confirmation_state !== "rejected"
          ) {
            await postInventoryMovement(
              client,
              current,
              -line.quantity,
              `Verified sale ${order.id}`,
              `sale:${storeId}:${order.id}:${line.id}`,
              null,
            );
            // A known sale reduces the last confirmed remote baseline; it never raises it.
            if (current.remote_manages_inventory !== false)
              await client.query(
                "UPDATE catalogue_variants SET remote_quantity=GREATEST(0,remote_quantity-$2) WHERE id=$1",
                [current.id, line.quantity],
              );
          }
          await client.query(
            `INSERT INTO catalogue_order_lines(store_id,order_id,line_id,variant_id,quantity,unit_price,currency,payment_status,order_status,applied,needs_review,provider_order_total,provider_paid_total,payment_ready)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
          ON DUPLICATE KEY UPDATE payment_status=$8,order_status=$9,applied=catalogue_order_lines.applied OR $10,needs_review=$11,provider_order_total=$12,provider_paid_total=$13,payment_ready=$14`,
            [
              storeId,
              order.id,
              line.id,
              initial.id,
              line.quantity,
              line.unit_price,
              order.currency_code.toUpperCase(),
              order.payment_status,
              order.status,
              shouldApply &&
                !review &&
                previous?.confirmation_state !== "rejected",
              review,
              order.total ?? null,
              order.paid_total ?? null,
              orderPaymentReady(order),
            ],
          );
        }
      const known = (
        await client.query<{
          order_id: string;
          line_id: string;
          review_signature: string | null;
        }>(
          "SELECT order_id,line_id,review_signature FROM catalogue_order_lines WHERE variant_id=$1",
          [initial.id],
        )
      ).rows;
      const observed = new Set(
        orders.flatMap((order) =>
          order.items
            .filter((line) => line.variant_id === initial.checkout_reference_id)
            .map((line) => `${order.id}:${line.id}`),
        ),
      );
      for (const line of known)
        if (
          !observed.has(`${line.order_id}:${line.line_id}`) &&
          line.review_signature !== `missing:${line.order_id}:${line.line_id}`
        )
          await client.query(
            "UPDATE catalogue_order_lines SET needs_review=true WHERE store_id=$1 AND order_id=$2 AND line_id=$3",
            [storeId, line.order_id, line.line_id],
          );
      await client.query(
        "UPDATE catalogue_variants SET order_review=EXISTS(SELECT 1 FROM catalogue_order_lines WHERE variant_id=$1 AND needs_review) WHERE id=$1",
        [initial.id],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export async function pollCatalogueOrders(client: PoolClient, storeId: string) {
  const mapped = (
    await client.query(
      "SELECT 1 FROM catalogue_variants WHERE store_id=$1 AND checkout_reference_id IS NOT NULL LIMIT 1",
      [storeId],
    )
  ).rowCount;
  if (mapped)
    await reconcileCatalogueOrders(
      client,
      storeId,
      await catalogueSyncDependencies.orders().all(),
    );
}

export async function linkCatalogueVariant(
  id: string,
  expected: string,
  remoteProductId: string,
  actor: string,
) {
  return withCatalogueStoreLock(async (client, storeId) => {
    if ((await client.query(
      "SELECT 1 FROM catalogue_anchors WHERE store_id=$1 AND hostinger_product_id=$2",
      [storeId, remoteProductId],
    )).rowCount)
      throw new AdminError("A product anchor cannot be linked as a checkout SKU.");
    const api = catalogueSyncDependencies.catalogue();
    const remote = await api.product(remoteProductId);
    const item = remote.variants.length === 1 ? remote.variants[0] : undefined;
    if (
      remote.type !== "physical" ||
      remote.variants.length !== 1 ||
      !item ||
      item.inventory_quantity === null ||
      item.inventory_quantity < 0
    )
      throw new AdminError(
        "Link a physical Hostinger product with tracked, known stock and one unambiguous checkout item.",
      );
    const remoteVariantId = item.id;
    const orders = await catalogueSyncDependencies.orders().all();
    await client.query("BEGIN");
    try {
      const local = (
        await client.query<CatalogueVariant>(
          "SELECT * FROM catalogue_variants WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (local) assertEnvironment(local.is_test);
      if (!local || local.revision !== expected)
        throw new AdminError("SKU changed. Reload before linking.");
      if (local.checkout_policy === "stock_required" && !item.manage_inventory)
        throw new AdminError(
          "Legacy stock-required items must track provider inventory.",
        );
      if (local.checkout_reference_id)
        throw new AdminError(
          "This SKU is already mapped; use synchronization instead of replacing its baseline.",
        );
      if (local.on_hand !== 0 && local.on_hand !== item.inventory_quantity)
        throw new AdminError(
          "Existing stock differs. Reconcile the local inventory before adopting this Hostinger balance.",
        );
      if (local.on_hand === 0 && item.inventory_quantity > 0)
        await postInventoryMovement(
          client,
          local,
          item.inventory_quantity,
          "Adopt verified Hostinger stock baseline",
          `baseline:${id}`,
          actor,
        );
      await client.query(
        "UPDATE catalogue_variants SET store_id=$2,hostinger_product_id=$3,checkout_reference_id=$4,remote_quantity=$5,sync_state='pending',sync_error=NULL,revision=$6,remote_manages_inventory=$7,checked_at=now() WHERE id=$1",
        [
          id,
          storeId,
          remoteProductId,
          remoteVariantId,
          item.inventory_quantity,
          randomUUID(),
          item.manage_inventory,
        ],
      );
      for (const order of orders)
        for (const line of order.items.filter(
          (value) => value.variant_id === remoteVariantId,
        ))
          await client.query(
            "INSERT INTO catalogue_order_lines(store_id,order_id,line_id,variant_id,quantity,unit_price,currency,payment_status,order_status,baseline,needs_review) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,true,$10)",
            [
              storeId,
              order.id,
              line.id,
              id,
              line.quantity,
              line.unit_price,
              order.currency_code.toUpperCase(),
              order.payment_status,
              order.status,
              orderNeedsReview(order, line.returned_quantity),
            ],
          );
      await client.query(
        "UPDATE catalogue_variants SET order_review=EXISTS(SELECT 1 FROM catalogue_order_lines WHERE variant_id=$1 AND needs_review) WHERE id=$1",
        [id],
      );
      await client.query("COMMIT");
      return catalogueProduct(local.product_id, client);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function syncCatalogueVariant(id: string, expected: string) {
  return withCatalogueStoreLock(async (client, storeId) => {
    await pollCatalogueOrders(client, storeId);
    const local = variantRow(
      (
        await client.query<CatalogueVariant>(
          "SELECT * FROM catalogue_variants WHERE id=$1",
          [id],
        )
      ).rows[0] ??
        (() => {
          throw new AdminError("SKU not found.");
        })(),
    );
    assertEnvironment(local.is_test);
    if (local.revision !== expected)
      throw new AdminError(
        "Inventory changed during reconciliation. Reload before synchronizing.",
      );
    if (
      !local.hostinger_product_id ||
      !local.checkout_reference_id ||
      local.store_id !== storeId
    )
      throw new AdminError("Link or create the Hostinger SKU first.");
    if (local.order_review || local.sync_state === "uncertain")
      throw new AdminError(
        "This SKU needs order or uncertain-write review before synchronization.",
      );
    const product = await catalogueProduct(local.product_id, client);
    const api = catalogueSyncDependencies.catalogue();
    const remote = await api.product(local.hostinger_product_id);
    const current = remote.variants.find(
      (item) => item.id === local.checkout_reference_id,
    );
    if (
      remote.type !== "physical" ||
      !current ||
      (local.checkout_policy === "stock_required" &&
        !current.manage_inventory) ||
      current.inventory_quantity !== local.remote_quantity
    ) {
      await client.query(
        "UPDATE catalogue_variants SET sync_state='review',sync_error='Remote stock differs from the reconciled baseline.' WHERE id=$1",
        [id],
      );
      throw new AdminError(
        "Remote stock differs. Reconcile sales and review the quantities before syncing; no quantity was overwritten.",
      );
    }
    const prices = current.prices.map((price) => ({
      currency: price.currency_code.toLowerCase(),
      amount:
        price.currency_code.toUpperCase() === product.currency
          ? local.price_minor
          : price.amount,
      sale_amount:
        price.currency_code.toUpperCase() === product.currency
          ? null
          : price.sale_amount,
    }));
    if (
      !prices.some((price) => price.currency.toUpperCase() === product.currency)
    )
      throw new AdminError(
        "The Hostinger SKU has no price in the catalogue currency.",
      );
    await client.query(
      "UPDATE catalogue_variants SET sync_state='uncertain',sync_error='Synchronization has started; reload to review its outcome.' WHERE id=$1",
      [id],
    );
    try {
      await api.updateVariant(remote.id, {
        variant_id: current.id,
        sku: local.sku,
        inventory_quantity: local.on_hand,
        manage_inventory: local.checkout_policy === "stock_required",
        prices,
      });
      const confirmed = (await api.product(remote.id)).variants.find(
        (item) => item.id === current.id,
      );
      const confirmedPrice = confirmed?.prices.find(
        (price) => price.currency_code.toUpperCase() === product.currency,
      );
      if (
        !confirmed ||
        confirmed.manage_inventory !==
          (local.checkout_policy === "stock_required") ||
        confirmed.sku !== local.sku ||
        confirmed.inventory_quantity !== local.on_hand ||
        (confirmedPrice?.sale_amount ?? confirmedPrice?.amount) !==
          local.price_minor
      )
        throw new Error("Synchronization could not be verified.");
      await api.update(remote.id, {
        name: `${product.name} - ${local.label}`,
        description: product.description,
        status:
          product.status === "published" && local.active
            ? "published"
            : "draft",
      });
      const verified = await api.product(remote.id);
      const expectedStatus =
        product.status === "published" && local.active ? "published" : "draft";
      if (
        verified.title !== `${product.name} - ${local.label}` ||
        verified.status !== expectedStatus ||
        (verified.description !== undefined &&
          (verified.description ?? "") !== product.description)
      )
        throw new Error("Product details could not be verified.");
      const updated = await client.query(
        "UPDATE catalogue_variants SET remote_quantity=$2,sync_state='synced',sync_error=NULL,remote_manages_inventory=$5,checked_at=now() WHERE id=$1 AND revision=$3 AND EXISTS(SELECT 1 FROM catalogue_products p WHERE p.id=product_id AND p.revision=$4)",
        [
          id,
          local.on_hand,
          local.revision,
          product.revision,
          confirmed.manage_inventory,
        ],
      );
      if (!updated.rowCount) {
        await client.query(
          "UPDATE catalogue_variants SET sync_state='review',sync_error='Local SKU changed during synchronization.' WHERE id=$1",
          [id],
        );
        throw new AdminError(
          "SKU changed during synchronization. Review both quantities before another write.",
        );
      }
    } catch (error) {
      if (error instanceof AdminError) throw error;
      throw new AdminError(
        "Hostinger synchronization could not be confirmed. Review current values before another stock write.",
      );
    }
    return catalogueProduct(local.product_id, client);
  });
}

export async function createCatalogueRemoteSku(id: string, expected: string) {
  return withCatalogueStoreLock(async (client, storeId) => {
    const local = variantRow(
      (
        await client.query<CatalogueVariant>(
          "SELECT * FROM catalogue_variants WHERE id=$1",
          [id],
        )
      ).rows[0] ??
        (() => {
          throw new AdminError("SKU not found.");
        })(),
    );
    assertEnvironment(local.is_test);
    if (local.revision !== expected || local.checkout_reference_id)
      throw new AdminError(
        "SKU changed or already mapped. Reload before continuing.",
      );
    const product = await catalogueProduct(local.product_id, client);
    const api = catalogueSyncDependencies.catalogue();
    const receipt = (
      await client.query(
        "SELECT state,store_id,remote_product_id AS hostinger_product_id FROM catalogue_provisioning WHERE variant_id=$1",
        [id],
      )
    ).rows[0];
    if (receipt && receipt.store_id !== storeId)
      throw new AdminError(
        "The creation receipt belongs to another or unknown store. Review it before continuing.",
      );
    let remoteId: string = receipt?.hostinger_product_id;
    if (receipt && !remoteId)
      throw new AdminError(
        "An earlier creation may have reached Hostinger. Review and link the existing record; do not create another copy.",
      );
    if (!receipt) {
      await client.query(
        "INSERT INTO catalogue_provisioning(variant_id,state,store_id) VALUES($1,'pending',$2)",
        [id, storeId],
      );
      try {
        remoteId = await api.create({
          name: `${product.name} - ${local.label}`,
          description: product.description,
          price: local.price_minor,
          currency: product.currency.toLowerCase(),
        });
        await client.query(
          "UPDATE catalogue_provisioning SET state='complete',remote_product_id=$2 WHERE variant_id=$1",
          [id, remoteId],
        );
      } catch (error) {
        await client.query(
          "UPDATE catalogue_provisioning SET state='uncertain' WHERE variant_id=$1",
          [id],
        );
        throw new AdminError(
          `SKU creation could not be confirmed.${error instanceof ApiConnectionError ? ` ${error.message}${error.code ? ` (${error.code})` : ""}` : ""} Review Hostinger and link its record before another creation.`,
        );
      }
    }
    // Creation publishes immediately; disable the new external item until its tracked stock is initialized.
    await api.update(remoteId, {
      name: `${product.name} - ${local.label}`,
      status: "draft",
    });
    const remote = await api.product(remoteId);
    if (remote.variants.length !== 1)
      throw new AdminError(
        "Review the created product: expected one checkout variant.",
      );
    const variant = remote.variants[0];
    if (
      variant.manage_inventory !==
        (local.checkout_policy === "stock_required") ||
      variant.sku !== local.sku
    )
      await api.updateVariant(remoteId, {
        variant_id: variant.id,
        sku: local.sku,
        inventory_quantity: 0,
        manage_inventory: local.checkout_policy === "stock_required",
      });
    // Persist the creation ID above; a failure here can be resumed without another creation.
    const confirmed = (await api.product(remoteId)).variants[0];
    if (
      !confirmed ||
      confirmed.manage_inventory !==
        (local.checkout_policy === "stock_required") ||
      confirmed.inventory_quantity === null ||
      confirmed.inventory_quantity < 0
    )
      throw new AdminError("Created SKU stock setup needs review.");
    const mapped = await client.query(
      "UPDATE catalogue_variants SET store_id=$2,hostinger_product_id=$3,checkout_reference_id=$4,remote_quantity=$5,sync_state='pending',sync_error=NULL,revision=$6,remote_manages_inventory=$8 WHERE id=$1 AND revision=$7",
      [
        id,
        storeId,
        remoteId,
        confirmed.id,
        confirmed.inventory_quantity,
        randomUUID(),
        expected,
        confirmed.manage_inventory,
      ],
    );
    if (!mapped.rowCount)
      throw new AdminError(
        "Local SKU changed during setup. The known Hostinger creation is retained; reload before continuing.",
      );
    return catalogueProduct(local.product_id, client);
  });
}

export async function reviewCatalogueVariant(
  id: string,
  expected: string,
  reason: string,
  actor: string,
) {
  return withCatalogueStoreLock(async (client, storeId) => {
    const orders = await catalogueSyncDependencies.orders().all();
    await reconcileCatalogueOrders(client, storeId, orders);
    const local = (
      await client.query<CatalogueVariant>(
        "SELECT * FROM catalogue_variants WHERE id=$1",
        [id],
      )
    ).rows[0];
    if (local) assertEnvironment(local.is_test);
    if (
      !local ||
      local.revision !== expected ||
      local.store_id !== storeId ||
      !local.hostinger_product_id ||
      !local.checkout_reference_id
    )
      throw new AdminError("SKU changed. Reload before accepting a review.");
    const remote = await catalogueSyncDependencies
      .catalogue()
      .product(local.hostinger_product_id);
    const variant = remote.variants.find(
      (value) => value.id === local.checkout_reference_id,
    );
    if (
      !variant ||
      (local.checkout_policy === "stock_required" &&
        !variant.manage_inventory) ||
      variant.inventory_quantity !== local.on_hand
    )
      throw new AdminError(
        "Local and tracked remote quantities must agree first. Record a reasoned local adjustment if stock disposition requires it.",
      );
    for (const order of orders) {
      if (order.items.some((line) => line.variant_id === local.checkout_reference_id)) {
        const snapshot = (await client.query<{app_environment: string}>("SELECT app_environment FROM order_snapshots WHERE store_id=$1 AND order_id=$2", [storeId, order.id])).rows[0];
        if (snapshot?.app_environment !== (local.is_test ? "test" : "production")) throw new AdminError("Mixed or cross-environment orders require review; their hold cannot be cleared here.");
      }
      if (
        order.items.some(
          (line) => line.variant_id === local.checkout_reference_id,
        ) &&
        !orderPaymentReady(order) &&
        !/cancel|refund|fail/i.test(`${order.status} ${order.payment_status}`)
      )
        throw new AdminError(
          "An unpaid or pending order still needs resolution in Hostinger.",
        );
    }
    await client.query("BEGIN");
    try {
      const locked = (
        await client.query<CatalogueVariant>(
          "SELECT * FROM catalogue_variants WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (locked.revision !== expected)
        throw new AdminError("Inventory changed during review.");
      for (const order of orders)
        for (const line of order.items.filter(
          (value) => value.variant_id === local.checkout_reference_id,
        ))
          await client.query(
            "UPDATE catalogue_order_lines SET review_signature=$4,needs_review=false,baseline=baseline OR (NOT applied AND $5) WHERE store_id=$1 AND order_id=$2 AND line_id=$3",
            [
              storeId,
              order.id,
              line.id,
              lineSignature(order, line),
              local.checkout_policy === "stock_required",
            ],
          );
      const recorded = (
        await client.query<{ order_id: string; line_id: string }>(
          "SELECT order_id,line_id FROM catalogue_order_lines WHERE variant_id=$1",
          [id],
        )
      ).rows;
      const seen = new Set(
        orders.flatMap((order) =>
          order.items
            .filter((line) => line.variant_id === local.checkout_reference_id)
            .map((line) => `${order.id}:${line.id}`),
        ),
      );
      for (const line of recorded)
        if (!seen.has(`${line.order_id}:${line.line_id}`))
          await client.query(
            "UPDATE catalogue_order_lines SET needs_review=false,baseline=true,review_signature=$4 WHERE store_id=$1 AND order_id=$2 AND line_id=$3",
            [
              storeId,
              line.order_id,
              line.line_id,
              `missing:${line.order_id}:${line.line_id}`,
            ],
          );
      await client.query(
        "INSERT INTO catalogue_sync_reviews(id,variant_id,actor_id,reason,remote_quantity) VALUES($1,$2,$3,$4,$5)",
        [randomUUID(), id, actor, reason, variant.inventory_quantity],
      );
      await client.query(
        "UPDATE catalogue_variants SET remote_quantity=$2,order_review=false,sync_state='pending',sync_error=NULL,revision=$3 WHERE id=$1",
        [id, variant.inventory_quantity, randomUUID()],
      );
      await client.query("COMMIT");
      return catalogueProduct(local.product_id, client);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}
