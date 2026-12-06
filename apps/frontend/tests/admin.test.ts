import assert from "node:assert/strict";
import { test, afterEach } from "node:test";

import axios, { AxiosHeaders } from "axios";

import {
  hashPassword,
  hashToken,
  verifyPassword,
} from "@/shared/auth/password";
import {
  displayUnits,
  toMinorUnits,
  variantPayload,
} from "@/shared/utils/admin-catalogue";
import { AdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import { StorefrontApi } from "@/shared/api/storefront.api";
import type { AdminVariant } from "@/shared/types/admin";

const originalAdapter = axios.defaults.adapter;
afterEach(() => {
  axios.defaults.adapter = originalAdapter;
});

test("passwords are salted, verified, and never stored as plaintext", async () => {
  const first = await hashPassword("correct horse battery staple");
  const second = await hashPassword("correct horse battery staple");
  assert.notEqual(first, second);
  assert.equal(first.includes("correct horse"), false);
  assert.equal(
    await verifyPassword("correct horse battery staple", first),
    true,
  );
  assert.equal(await verifyPassword("incorrect", first), false);
  assert.equal(await verifyPassword("incorrect", "malformed"), false);
  assert.match(hashToken("session"), /^[a-f0-9]{64}$/);
});

test("prices convert exactly across currencies and reject unsafe or imprecise inputs", () => {
  assert.equal(toMinorUnits("12.34", "INR"), 1234);
  assert.equal(toMinorUnits("15", "JPY"), 15);
  assert.equal(toMinorUnits("1.234", "KWD"), 1234);
  assert.equal(toMinorUnits("0", "INR"), 0);
  assert.equal(displayUnits(1234, "KWD"), "1.234");
  assert.equal(displayUnits(5, "INR"), "0.05");

  for (const input of [
    "-1",
    "1e3",
    "1.001",
    "Infinity",
    "",
    "9007199254740992",
  ])
    assert.throws(() => toMinorUnits(input, "INR"));
  assert.throws(() => toMinorUnits("1.1", "JPY"));
  assert.throws(() => toMinorUnits("1", "ZZZ"));
});

const variant: AdminVariant = {
  id: "variant_test",
  title: "Test",
  sku: null,
  inventory_quantity: 10,
  manage_inventory: true,
  prices: [
    { amount: 1200, sale_amount: 1000, currency_code: "inr" },
    { amount: 200, sale_amount: null, currency_code: "usd" },
  ],
};
const input = {
  id: "variant_test",
  inventoryQuantity: "0",
  manageInventory: false,
  prices: [
    { currency: "INR", amount: "12.00", sale: "10.00" },
    { currency: "USD", amount: "2.00", sale: "" },
  ],
};

test("variant payload preserves the complete currency list, sales, zero stock, and tracking", () => {
  assert.deepEqual(variantPayload(input, variant), {
    variant_id: variant.id,
    inventory_quantity: 0,
    manage_inventory: false,
    prices: [
      { currency: "inr", amount: 1200, sale_amount: 1000 },
      { currency: "usd", amount: 200, sale_amount: null },
    ],
  });
  assert.throws(() =>
    variantPayload({ ...input, prices: input.prices.slice(0, 1) }, variant),
  );
  assert.throws(() =>
    variantPayload(
      { ...input, prices: [input.prices[0], input.prices[0]] },
      variant,
    ),
  );
  for (const inventoryQuantity of ["-1", "1.5", "2147483648"])
    assert.throws(() =>
      variantPayload({ ...input, inventoryQuantity }, variant),
    );
  assert.throws(() =>
    variantPayload(
      {
        ...input,
        prices: [{ ...input.prices[0], sale: "13.00" }, input.prices[1]],
      },
      variant,
    ),
  );
});

test("management reads observed title/type contracts, paginates variants, and sends scoped writes", async () => {
  const requests: { url: string; data: unknown; params: unknown }[] = [];
  const product = {
    id: "prod_test",
    title: "Test",
    type: "physical",
    status: "published",
    variants: [variant],
  };

  axios.defaults.adapter = async (config) => {
    requests.push({
      url: config.url ?? "",
      data: config.data ? JSON.parse(config.data) : null,
      params: config.params,
    });
    let data: unknown = {
      data: [product],
      meta: { current_page: 1, per_page: 50, total: 1 },
    };

    if (config.url?.endsWith("/variants") && config.method === "get")
      data = {
        data: [variant],
        meta: { current_page: 1, per_page: 50, total: 1 },
      };
    if (config.url?.endsWith("/physical"))
      data = { product: { id: "prod_new" }, admin_url: "https://example.test" };

    return {
      data,
      config,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
    };
  };
  const api = new AdminCatalogueApi("test-only", "store_test");
  assert.equal((await api.product("prod_test")).title, "Test");
  await api.update("prod_test", { name: "Renamed", status: "draft" });
  assert.deepEqual(requests.at(-1)?.data, { name: "Renamed", status: "draft" });
  await api.updateVariant("prod_test", variantPayload(input, variant));
  assert.match(
    requests.at(-1)?.url ?? "",
    /stores\/store_test\/products\/prod_test\/variants\/batch$/,
  );
  assert.deepEqual(
    requests.at(-1)?.data,
    {
      variants: [
        {
          variant_id: variant.id,
          inventory_quantity: 0,
          manage_inventory: false,
          prices: [
            { currency: "inr", amount: 1200, sale_amount: 1000 },
            { currency: "usd", amount: 200 },
          ],
        },
      ],
    },
    "optional absent sale prices must not be serialized as null",
  );
  await api.updateVariant("prod_test", {
    variant_id: variant.id,
    prices: [{ currency: "INR", amount: 100, sale_amount: 0 }],
  });
  assert.deepEqual(requests.at(-1)?.data, {
    variants: [
      {
        variant_id: variant.id,
        prices: [{ currency: "inr", amount: 100, sale_amount: 0 }],
      },
    ],
  });
  await api.updateVariant("prod_test", {
    variant_id: variant.id,
    sku: "SETUP",
    inventory_quantity: 0,
    manage_inventory: true,
  });
  assert.deepEqual(
    requests.at(-1)?.data,
    {
      variants: [
        {
          variant_id: variant.id,
          sku: "SETUP",
          inventory_quantity: 0,
          manage_inventory: true,
        },
      ],
    },
    "tracking setup preserves existing prices by omitting price replacement",
  );
  assert.equal(
    await api.create({
      name: "New",
      description: "",
      price: 100,
      currency: "inr",
    }),
    "prod_new",
  );
  assert.deepEqual(requests.at(-1)?.data, { name: "New", price: 100, currency: "inr" });
  await api.create({ name: "Described", description: "Product information", price: 100, currency: "inr" });
  assert.deepEqual(requests.at(-1)?.data, { name: "Described", price: 100, currency: "inr", description: "Product information" });
  await api.update("prod_test", { name: "Blank", description: "  ", status: "draft" });
  assert.deepEqual(requests.at(-1)?.data, { name: "Blank", status: "draft" });
  await api.update("prod_test", { name: "Described", description: "Product information", status: "draft" });
  assert.deepEqual(requests.at(-1)?.data, { name: "Described", status: "draft", description: "Product information" });
});

test("filtered public catalogue paginates the complete selection and loads only visible variants", async () => {
  const publicProduct = (index: number) => ({
    id: `prod_${index}`,
    title: `Product ${index}`,
    subtitle: null,
    thumbnail: null,
    type: { value: "physical" },
    is_available: true,
    purchasable: true,
    custom_fields: [],
  });
  const selection = Array.from({ length: 15 }, (_, index) =>
    publicProduct(index),
  );
  let variantIds = "";

  axios.defaults.adapter = async (config) => {
    assert.equal(config.headers.Authorization, undefined);
    let data: unknown;

    if (config.url?.endsWith("/metadata"))
      data = {
        store: {
          default_currency_code: "inr",
          has_payment_methods: true,
          is_test_payment_enabled: false,
        },
      };
    else {
      assert.ok(config.url?.endsWith("/variants"));
      variantIds = config.params.product_ids;
      data = { data: [], count: 0, offset: 0, limit: 100 };
    }

    return {
      data,
      config,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
    };
  };
  const result = await new StorefrontApi("scha_test").getCatalog(2, selection);
  assert.equal(result.count, 15);
  assert.deepEqual(
    result.products.map((product) => product.id),
    ["prod_12", "prod_13", "prod_14"],
  );
  assert.equal(variantIds, "prod_12,prod_13,prod_14");
});
