import "server-only";

import { isTestApp } from "@/shared/config/app-environment";

import { z } from "zod";
import { StorefrontApi } from "@/shared/api/storefront.api";
import { getMysqlPool } from "@/shared/database/mysql";
import {
  withCatalogueStoreLock,
  pollCatalogueOrders,
  catalogueSyncDependencies,
  configuredStore,
} from "@/shared/services/catalogue-sync";
import { canQuickCheckout } from "@/shared/utils/storefront";
import { stockDecision } from "@/shared/utils/stock";
import { stockInputSchema, type Availability } from "@/shared/types/stock";
import { StockNotFound } from "@/shared/services/stock-errors";
import type { CatalogueVariant } from "@/shared/types/catalogue";

export async function catalogueAvailability(
  values: unknown,
): Promise<Availability> {
  const input = stockInputSchema.parse(values);
  if (!z.uuid().safeParse(input.variantId).success) throw new StockNotFound();
  return withCatalogueStoreLock(async (client, storeId) => {
    let local = (
      await client.query<
        CatalogueVariant & { status: string; currency: string }
      >(
        `SELECT v.*,p.status,p.currency FROM catalogue_variants v JOIN catalogue_products p ON p.id=v.product_id WHERE v.id=$1 AND p.is_test=${isTestApp() ? 1 : 0}`,
        [input.variantId],
      )
    ).rows[0];
    if (!local || local.status !== "published" || !local.active)
      throw new StockNotFound();
    const unavailable: Availability = {
      variantId: local.id,
      productId: local.product_id,
      requestedQuantity: input.quantity,
      state: "unavailable",
      canOrder: false,
      checkedAt: null,
      stale: true,
    };
    if (local.checkout_policy === "admin_confirmation") {
      if (
        local.store_id !== storeId ||
        !local.hostinger_product_id ||
        !local.checkout_reference_id ||
        local.remote_manages_inventory !== false
      )
        return unavailable;
      const api = new StorefrontApi(
        process.env.HOSTINGER_SALES_CHANNEL_ID ?? "",
      );
      const context = await api.checkoutContext(local.checkout_reference_id);
      const remote = await catalogueSyncDependencies
        .catalogue()
        .product(local.hostinger_product_id);
      const item = remote.variants.find(
        (variant) => variant.id === local.checkout_reference_id,
      );
      const price = item?.prices.find(
        (price) => price.currency_code.toUpperCase() === local.currency,
      );
      if (
        !context ||
        context.product.id !== remote.id ||
        remote.status !== "published" ||
        remote.type !== "physical" ||
        !item ||
        item.manage_inventory ||
        context.variant.manage_inventory ||
        (price?.sale_amount ?? price?.amount) !== Number(local.price_minor) ||
        !Number.isSafeInteger(Number(local.price_minor) * input.quantity) ||
        (context.variant.prices.find(
          (value) => value.currency_code.toUpperCase() === local.currency,
        )?.sale_amount ??
          context.variant.prices.find(
            (value) => value.currency_code.toUpperCase() === local.currency,
          )?.amount) !== Number(local.price_minor) ||
        context.metadata.default_currency_code.toUpperCase() !==
          local.currency ||
        !(
          context.metadata.has_payment_methods ||
          context.metadata.is_test_payment_enabled
        ) ||
        !context.variant.is_available ||
        !canQuickCheckout({ ...context.product, variants: [context.variant] })
      )
        return unavailable;
      const checkedAt = new Date().toISOString();
      const checked = await client.query(
        "UPDATE catalogue_variants SET checked_at=$2,checkout_checked_revision=$3 WHERE id=$1 AND revision=$3",
        [local.id, new Date(checkedAt), local.revision],
      );
      if (!checked.rowCount) return unavailable;
      return {
        ...unavailable,
        state: "awaiting_confirmation",
        canOrder: true,
        checkedAt,
        stale: false,
      };
    }
    if (
      local.store_id !== storeId ||
      !local.hostinger_product_id ||
      !local.checkout_reference_id ||
      local.sync_state !== "synced"
    )
      return unavailable;
    await pollCatalogueOrders(client, storeId);
    local = (
      await client.query<
        CatalogueVariant & { status: string; currency: string }
      >(
        `SELECT v.*,p.status,p.currency FROM catalogue_variants v JOIN catalogue_products p ON p.id=v.product_id WHERE v.id=$1 AND p.is_test=${isTestApp() ? 1 : 0}`,
        [input.variantId],
      )
    ).rows[0];
    if (!local || local.status !== "published" || !local.active)
      throw new StockNotFound();
    if (
      local.store_id !== storeId ||
      !local.hostinger_product_id ||
      !local.checkout_reference_id ||
      local.sync_state !== "synced" ||
      local.order_review
    )
      return unavailable;
    const api = new StorefrontApi(process.env.HOSTINGER_SALES_CHANNEL_ID ?? "");
    const context = await api.checkoutContext(local.checkout_reference_id);
    if (!context || context.product.id !== local.hostinger_product_id)
      return unavailable;
    const product = await catalogueSyncDependencies
      .catalogue()
      .product(local.hostinger_product_id);
    const variant = product.variants.find(
      (item) => item.id === local.checkout_reference_id,
    );
    const price = variant?.prices.find(
      (item) => item.currency_code.toUpperCase() === local.currency,
    );
    if (
      !variant ||
      product.status !== "published" ||
      product.type !== "physical" ||
      !variant.manage_inventory ||
      variant.inventory_quantity === null ||
      variant.inventory_quantity !== local.remote_quantity ||
      (price?.sale_amount ?? price?.amount) !== Number(local.price_minor)
    ) {
      await client.query(
        "UPDATE catalogue_variants SET sync_state='review',sync_error='Remote stock, tracking, price or visibility differs from the local catalogue.' WHERE id=$1",
        [local.id],
      );
      return unavailable;
    }
    const checkedAt = new Date().toISOString();
    await client.query(
      "UPDATE catalogue_variants SET checked_at=$2 WHERE id=$1",
      [local.id, new Date(checkedAt)],
    );
    if (local.on_hand === 0 || variant.inventory_quantity === 0)
      return stockDecision(
        input,
        {
          variantId: local.id,
          productId: local.product_id,
          quantity: 0,
          manageInventory: true,
          available: true,
        },
        true,
        true,
        checkedAt,
      );
    const eligible =
      canQuickCheckout({ ...context.product, variants: [context.variant] }) &&
      context.variant.is_available &&
      context.metadata.default_currency_code.toUpperCase() === local.currency &&
      (context.metadata.has_payment_methods ||
        context.metadata.is_test_payment_enabled);
    return stockDecision(
      input,
      {
        variantId: local.id,
        productId: local.product_id,
        quantity: Math.min(local.on_hand, variant.inventory_quantity),
        manageInventory: true,
        available: eligible,
      },
      true,
      eligible,
      checkedAt,
    );
  });
}

async function localCheckoutItem(input: {
  variantId: string;
  quantity: number;
}) {
  const storeId = configuredStore();
  const row = (
    await getMysqlPool().query<
      CatalogueVariant & { status: string; currency: string }
    >(
      `SELECT v.*,p.status,p.currency FROM catalogue_variants v JOIN catalogue_products p ON p.id=v.product_id WHERE v.id=$1 AND p.is_test=${isTestApp() ? 1 : 0}`,
      [z.uuid().parse(input.variantId)],
    )
  ).rows[0];
  if (
    !row ||
    row.status !== "published" ||
    !row.active ||
    row.store_id !== storeId ||
    !row.checkout_reference_id ||
    (row.checkout_policy === "stock_required" &&
      (row.sync_state !== "synced" ||
        row.order_review ||
        row.on_hand < input.quantity)) ||
    (row.checkout_policy === "admin_confirmation" &&
      (row.remote_manages_inventory !== false ||
        row.checkout_checked_revision !== row.revision)) ||
    !row.checked_at ||
    Date.now() - new Date(row.checked_at).getTime() > 30_000
  )
    throw new Error("SKU availability changed before checkout.");
  return {
    variantId: row.checkout_reference_id,
    quantity: input.quantity,
    amount: Number(row.price_minor),
    currency: row.currency.toUpperCase(),
  };
}

export async function checkoutLocalVariant(input: {
  variantId: string;
  quantity: number;
}) {
  const item = await localCheckoutItem(input);
  return new StorefrontApi(
    process.env.HOSTINGER_SALES_CHANNEL_ID ?? "",
  ).quickCheckout(item, process.env.HOSTINGER_STORE_URL ?? "");
}

export async function checkoutLocalCart(
  input: import("@/shared/types/cart").CartCheckout,
) {
  const items = [];
  for (const line of input.items) {
    const item = await localCheckoutItem(line);
    if (item.amount !== line.amount || item.currency !== line.currency)
      throw new Error("Cart prices changed before checkout.");
    items.push(item);
  }
  if (
    new Set(items.map((item) => item.variantId)).size !== items.length ||
    new Set(items.map((item) => item.currency)).size !== 1
  )
    throw new Error("Invalid cart mappings or currencies.");
  return new StorefrontApi(
    process.env.HOSTINGER_SALES_CHANNEL_ID ?? "",
  ).cartCheckout(items, process.env.HOSTINGER_STORE_URL ?? "");
}
