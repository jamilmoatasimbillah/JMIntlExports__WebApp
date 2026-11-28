import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import axios, {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";

import { ApiConnectionError } from "@/shared/api/_base.api";
import { StorefrontApi } from "@/shared/api/storefront.api";
import {
  quickCheckoutSchema,
  type StorefrontPrice,
  type StorefrontProduct,
} from "@/shared/types/storefront";
import {
  canQuickCheckout,
  formatPrice,
  quantityLimit,
  safeImageUrl,
} from "@/shared/utils/storefront";

const originalAdapter = axios.defaults.adapter;
afterEach(() => {
  axios.defaults.adapter = originalAdapter;
});

const price: StorefrontPrice = {
  amount: 14900,
  sale_amount: 12000,
  currency_code: "inr",
  currency: { code: "inr", decimal_digits: 2 },
};
const variant = {
  id: "variant_test",
  product_id: "prod_test",
  title: "200g",
  prices: [price],
  is_available: true,
  manage_inventory: true,
  inventory_quantity: 3,
};
const product: StorefrontProduct = {
  id: "prod_test",
  title: "Raisins",
  subtitle: null,
  thumbnail: null,
  type: { value: "physical" },
  is_available: true,
  purchasable: true,
  custom_fields: [],
  variants: [variant],
};

function respond(config: InternalAxiosRequestConfig, data: unknown) {
  return {
    config,
    data,
    status: 200,
    statusText: "OK",
    headers: new AxiosHeaders(),
  };
}

test("formats sale, regular, zero-sale and zero-decimal currency amounts", () => {
  assert.equal(formatPrice(price), "₹120");
  assert.equal(formatPrice(price, price.amount), "₹149");
  assert.equal(formatPrice({ ...price, sale_amount: 0 }), "₹0");
  assert.equal(
    formatPrice({
      ...price,
      amount: 500,
      sale_amount: null,
      currency: { code: "jpy", decimal_digits: 0 },
    }),
    "JP¥500",
  );
});

test("bounds quantities and blocks unsupported quick checkout configurations", () => {
  assert.equal(quantityLimit(variant), 3);
  assert.equal(quantityLimit({ ...variant, inventory_quantity: -2 }), 0);
  assert.equal(quantityLimit({ ...variant, manage_inventory: false }), 10000);
  assert.equal(canQuickCheckout(product), true);
  assert.equal(canQuickCheckout({ ...product, is_available: false }), false);
  assert.equal(
    canQuickCheckout({ ...product, custom_fields: [{ is_required: true }] }),
    false,
  );
  assert.equal(
    canQuickCheckout({ ...product, type: { value: "booking" } }),
    false,
  );
  for (const quantity of [0, -1, 1.5, 10001, NaN]) {
    assert.equal(
      quickCheckoutSchema.safeParse({ variantId: variant.id, quantity })
        .success,
      false,
    );
  }
  assert.equal(safeImageUrl("javascript:alert(1)"), undefined);
});

test("loads a channel-scoped runtime catalog with paginated variant inventory", async () => {
  const variantOffsets: number[] = [];
  axios.defaults.adapter = async (config) => {
    assert.equal(config.headers.Authorization, undefined);
    if (config.url?.endsWith("/metadata"))
      return respond(config, {
        store: {
          default_currency_code: "inr",
          has_payment_methods: false,
          is_test_payment_enabled: true,
        },
      });
    if (config.url?.endsWith("/products")) {
      assert.equal(config.params.offset, 12);
      return respond(config, {
        data: [
          {
            ...product,
            images: [
              {
                url: "https://images.example/one.png",
                order: 0,
                type: "image",
              },
              {
                url: "https://images.example/two.png",
                order: 1,
                type: "image",
              },
            ],
          },
        ],
        count: 13,
        offset: 12,
        limit: 12,
      });
    }
    assert.equal(config.params.product_ids, "prod_test");
    variantOffsets.push(config.params.offset);
    return respond(config, {
      data: Array.from(
        { length: config.params.offset ? 1 : 100 },
        () => variant,
      ),
      count: 101,
      offset: config.params.offset,
      limit: 100,
    });
  };
  const catalog = await new StorefrontApi("scha_test").getCatalog(2);
  assert.deepEqual(variantOffsets, [0, 100]);
  assert.equal(catalog.products[0].variants.length, 101);
  assert.equal(catalog.products[0].images?.length, 2);
  assert.equal(catalog.testMode, true);
  assert.equal(catalog.page, 2);
});

test("quick checkout sends only selected item and trusted callback origin without management credentials", async () => {
  axios.defaults.adapter = async (config) => {
    assert.equal(config.headers.Authorization, undefined);
    assert.equal(config.method, "post");
    assert.equal(config.url, "/channels/scha_test/checkout");
    assert.deepEqual(JSON.parse(config.data), {
      items: [{ variant_id: "variant_test", quantity: 2 }],
      success_url: "https://jm-store.codeken.app/checkout/success",
      cancel_url: "https://jm-store.codeken.app/checkout/cancel",
      locale: "en",
    });
    return respond(config, {
      url: "https://checkout.hostinger.com/test",
      cart_token: "not-exposed",
    });
  };
  assert.equal(
    await new StorefrontApi("scha_test").quickCheckout(
      { variantId: "variant_test", quantity: 2 },
      "https://jm-store.codeken.app",
    ),
    "https://checkout.hostinger.com/test",
  );
});

test("rejects checkout destination substitution and removes sensitive POST failure details", async () => {
  axios.defaults.adapter = async (config) =>
    respond(config, {
      url: "https://checkout.hostinger.com.evil.test/",
      cart_token: "secret",
    });
  await assert.rejects(
    new StorefrontApi("scha_test").quickCheckout(
      { variantId: "variant_test", quantity: 1 },
      "https://jm-store.codeken.app",
    ),
  );
  axios.defaults.adapter = async (config) => {
    throw new AxiosError("private-body", "ERR_BAD_REQUEST", config, undefined, {
      ...respond(config, { token: "private-body" }),
      status: 400,
    });
  };
  await assert.rejects(
    new StorefrontApi("scha_test").quickCheckout(
      { variantId: "variant_test", quantity: 1 },
      "https://jm-store.codeken.app",
    ),
    (error: unknown) => {
      assert.ok(error instanceof ApiConnectionError);
      assert.equal(error.status, 400);
      assert.equal("config" in error, false);
      assert.equal("response" in error, false);
      assert.equal(String(error).includes("private-body"), false);
      return true;
    },
  );
});
