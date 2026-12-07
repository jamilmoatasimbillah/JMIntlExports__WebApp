import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import type { CartItem, CartCheckout } from "@/shared/types/cart";
import type { Pool } from "@/shared/database/mysql";
import { cartDependencies, reviewCart } from "@/shared/services/cart";
import {
  commerceDependencies,
  checkoutResponse,
} from "@/shared/services/public-commerce";
import {
  publicCartDependencies,
  cartReviewResponse,
} from "@/shared/services/public-cart";
import { localStorefrontProduct } from "@/shared/database/catalogue-storefront";
import {
  normalizeCart,
  normalizeCheckout,
  restoreCart,
} from "@/shared/utils/cart";
import { StorefrontApi } from "@/shared/api/storefront.api";

const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const price = {
  amount: 10000,
  sale_amount: null,
  currency_code: "inr",
  currency: { code: "INR", decimal_digits: 2 },
};
const items = [
  { variantId: a, quantity: 2 },
  { variantId: b, quantity: 3 },
];
const lines = () =>
  items.map((item) => ({
    ...item,
    productId: "product",
    title: "Raisins",
    variantTitle: item.variantId === a ? "250g" : "500g",
    image: null,
    price,
    available: true,
    message: "Available",
  }));

test("cart merges variants, bounds quantities/lines, canonicalizes reviewed prices and restores only fresh intent", () => {
  assert.deepEqual(
    normalizeCart([items[1], items[0], { variantId: a, quantity: 3 }]),
    [{ variantId: a, quantity: 5 }, items[1]],
  );
  assert.throws(() =>
    normalizeCart([{ variantId: a, quantity: 10000 }, items[0]]),
  );
  assert.throws(() =>
    normalizeCart(
      Array.from({ length: 21 }, () => ({
        variantId: randomUUID(),
        quantity: 1,
      })),
    ),
  );
  for (const quantity of [0, -1, 1.5, NaN, Infinity])
    assert.throws(() => normalizeCart([{ variantId: a, quantity }]));
  const now = Date.now();
  const saved = (patch = {}) =>
    JSON.stringify({ version: 1, savedAt: now, items, ...patch });
  assert.deepEqual(restoreCart(saved(), now), items);
  assert.deepEqual(
    restoreCart(saved({ savedAt: now - 31 * 86400000 }), now),
    [],
  );
  assert.deepEqual(restoreCart(saved({ version: 2 }), now), []);
  assert.throws(() => restoreCart("{bad json"));
  const priced = items.map((item) => ({
    ...item,
    amount: 100,
    currency: "INR",
  }));
  assert.deepEqual(
    normalizeCheckout({ items: [...priced].reverse() }),
    normalizeCheckout({ items: priced }),
  );
  assert.throws(() =>
    normalizeCheckout({ items: [priced[0], { ...priced[0], amount: 200 }] }),
  );
});

test("cart review hides removed products, blocks mixed currencies and reports live availability by line", async (t) => {
  t.mock.method(
    cartDependencies,
    "pool",
    () =>
      ({
        query: async () => ({ rows: [{ product_id: "product" }] }),
      }) as unknown as Pool,
  );
  let mixed = false;
  t.mock.method(cartDependencies, "product", async () => ({
    id: "product",
    title: "Raisins",
    subtitle: null,
    thumbnail: null,
    type: { value: "physical" },
    is_available: true,
    purchasable: true,
    custom_fields: [],
    variants: items.map((item, index) => ({
      id: item.variantId,
      product_id: "product",
      title: index ? "500g" : "250g",
      is_available: true,
      manage_inventory: true,
      inventory_quantity: null,
      prices: [{ ...price, currency_code: mixed && index ? "usd" : "inr" }],
    })),
  }));
  let checks = 0;
  t.mock.method(cartDependencies, "availability", async (item: CartItem) => {
    checks++;
    return {
      variantId: item.variantId,
      productId: "product",
      requestedQuantity: item.quantity,
      state: item.variantId === a ? "in_stock" : "insufficient_stock",
      canOrder: item.variantId === a,
      checkedAt: null,
      stale: false,
    };
  });
  assert.equal((await reviewCart(items)).canCheckout, true);
  assert.equal(checks, 0);
  assert.equal((await reviewCart(items, true)).canCheckout, false);
  assert.equal(checks, 2);
  mixed = true;
  assert.equal((await reviewCart(items)).canCheckout, false);
  t.mock.method(cartDependencies, "product", async () => null);
  const removed = await reviewCart(items);
  assert.equal(removed.canCheckout, false);
  assert.equal(removed.lines[0].productId, null);
  assert.equal(removed.lines[0].price, null);
});

test("invalid detail identifiers fail before DB access; cart review validates origin/input and sanitizes failures", async (t) => {
  assert.equal(await localStorefrontProduct("../../admin"), null);
  const old = process.env.ADMIN_ORIGIN;
  process.env.ADMIN_ORIGIN = "https://shop.test";
  t.after(() => {
    if (old === undefined) delete process.env.ADMIN_ORIGIN;
    else process.env.ADMIN_ORIGIN = old;
  });
  t.mock.method(publicCartDependencies, "rateLimit", async () => true);
  t.mock.method(publicCartDependencies, "review", async () => ({
    lines: lines(),
    checked: false,
    canCheckout: true,
  }));
  const request = (body: unknown, origin = "https://shop.test") =>
    new Request("https://shop.test/api/cart/review", {
      method: "POST",
      headers: { origin },
      body: JSON.stringify(body),
    });
  assert.equal(
    (await cartReviewResponse(request({ items }, "https://evil.test"))).status,
    403,
  );
  assert.equal(
    (
      await cartReviewResponse(
        request({ items: [{ variantId: a, quantity: 0 }] }),
      )
    ).status,
    400,
  );
  const ok = await cartReviewResponse(request({ items }));
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  t.mock.method(publicCartDependencies, "review", async () => {
    throw new Error("private-password");
  });
  const failure = await cartReviewResponse(request({ items }));
  assert.equal(failure.status, 503);
  assert.doesNotMatch(await failure.text(), /private-password/);
});

test("whole-cart checkout blocks changed/invalid lines, canonicalizes retries and protects uncertain creation", async (t) => {
  const old = process.env.ADMIN_ORIGIN;
  process.env.ADMIN_ORIGIN = "https://shop.test";
  t.after(() => {
    if (old === undefined) delete process.env.ADMIN_ORIGIN;
    else process.env.ADMIN_ORIGIN = old;
  });
  const receipts = new Map<
    string,
    { input_hash: string; state: string; checkout_url: string | null }
  >();
  const pool = {
    query: async (sql: string, values: string[]) => {
      const id = values[0];
      if (sql.startsWith("INSERT")) {
        if (receipts.has(id)) return { rowCount: 0, rows: [] };
        receipts.set(id, {
          input_hash: values[1],
          state: "pending",
          checkout_url: null,
        });
        return { rowCount: 1, rows: [] };
      }
      if (sql.startsWith("SELECT")) return { rows: [receipts.get(id)] };
      const row = receipts.get(id)!;
      if (sql.includes("state='complete'")) {
        row.state = "complete";
        row.checkout_url = values[1];
      } else
        row.state = sql.includes("state='rejected'") ? "rejected" : values[1];
      return { rows: [], rowCount: 1 };
    },
  } as unknown as Pool;
  t.mock.method(commerceDependencies, "pool", () => pool);
  t.mock.method(commerceDependencies, "rateLimit", async () => true);
  let allowed = true;
  let changed = false;
  t.mock.method(commerceDependencies, "cartReview", async () => ({
    lines: lines().map((line) => ({
      ...line,
      price: { ...price, amount: changed ? 20000 : 10000 },
    })),
    canCheckout: allowed,
    checked: true,
  }));
  let created = 0;
  let fail = false;
  t.mock.method(
    commerceDependencies,
    "cartCheckout",
    async (input: CartCheckout) => {
      created++;
      assert.equal(input.items.length, 2);
      if (fail) throw new Error("lost response");
      return "https://checkout.hostinger.com/cart";
    },
  );
  const payload = {
    items: items.map((item) => ({ ...item, amount: 10000, currency: "INR" })),
  };
  const request = (id: string, body = payload) =>
    new Request("https://shop.test/api/checkout", {
      method: "POST",
      headers: { origin: "https://shop.test", "idempotency-key": id },
      body: JSON.stringify(body),
    });
  allowed = false;
  assert.equal((await checkoutResponse(request(randomUUID()))).status, 409);
  allowed = true;
  changed = true;
  assert.equal((await checkoutResponse(request(randomUUID()))).status, 409);
  assert.equal(created, 0);
  changed = false;
  const id = randomUUID();
  assert.equal((await checkoutResponse(request(id))).status, 200);
  assert.equal(
    (
      await checkoutResponse(
        request(id, { items: [...payload.items].reverse() }),
      )
    ).status,
    200,
  );
  assert.equal(created, 1);
  assert.equal(
    (
      await checkoutResponse(
        request(id, {
          items: payload.items.map((item) => ({ ...item, quantity: 1 })),
        }),
      )
    ).status,
    422,
  );
  fail = true;
  const uncertain = randomUUID();
  assert.equal((await checkoutResponse(request(uncertain))).status, 503);
  assert.equal((await checkoutResponse(request(uncertain))).status, 503);
  assert.equal(created, 2);
});

test("provider adapter sends several variants in one hosted checkout request", async (t) => {
  const api = new StorefrontApi("scha_test");
  let payload: unknown;
  t.mock.method(
    api as unknown as {
      post: (path: string, body: unknown) => Promise<unknown>;
    },
    "post",
    async (_path: string, body: unknown) => {
      payload = body;
      return { url: "https://checkout.hostinger.com/test" };
    },
  );
  assert.equal(
    await api.cartCheckout(items, "https://shop.test"),
    "https://checkout.hostinger.com/test",
  );
  assert.deepEqual(
    (payload as { items: unknown }).items,
    items.map((item) => ({
      variant_id: item.variantId,
      quantity: item.quantity,
    })),
  );
});
