import assert from "node:assert/strict";
import { test } from "node:test";

import {
  readListQuery,
  safeListReturn,
  productPrices,
  productStock,
} from "@/shared/utils/admin-table";
import type { AdminProduct } from "@/shared/types/admin";

const product: AdminProduct = {
  id: "prod_test",
  title: "Test",
  type: "physical",
  status: "published",
  variants: [
    {
      id: "v1",
      title: null,
      sku: null,
      manage_inventory: true,
      inventory_quantity: null,
      prices: [
        { currency_code: "inr", amount: 100, sale_amount: 0 },
        { currency_code: "usd", amount: 200, sale_amount: null },
      ],
    },
    {
      id: "v2",
      title: null,
      sku: null,
      manage_inventory: true,
      inventory_quantity: 0,
      prices: [{ currency_code: "inr", amount: 300, sale_amount: null }],
    },
    {
      id: "v3",
      title: null,
      sku: null,
      manage_inventory: false,
      inventory_quantity: null,
      prices: [],
    },
  ],
};

test("table summaries preserve currencies, zero sale prices and unknown/untracked stock", () => {
  assert.deepEqual(productPrices(product), ["INR 0.00–3.00", "USD 2.00"]);
  assert.deepEqual(productStock(product), [
    "1 out of stock",
    "1 untracked",
    "1 unknown",
  ]);
  assert.deepEqual(productStock({ ...product, variants: undefined }), [
    "Unknown",
  ]);
});

test("list queries normalize invalid values and return links cannot escape admin lists", () => {
  const query = readListQuery(
    new URLSearchParams(
      "view=other&page=-3&status=bad&draftState=bad&sort=bad",
    ),
  );
  assert.equal(query.page, 1);
  assert.equal(query.view, "catalogue");
  assert.equal(query.status, "");
  assert.equal(query.draftState, "all");
  for (const target of [
    "https://evil.test",
    "//evil.test",
    "/admin/products/../../elsewhere",
    "/admin/products?returnTo=https://evil.test",
  ]) {
    assert.ok(!safeListReturn(target).includes("evil.test"));
  }
  assert.equal(
    safeListReturn(
      "/admin/products?view=drafts&page=2&q=raisins&draftState=review",
    ),
    "/admin/products?q=raisins&page=2&view=drafts&draftState=review",
  );
});
