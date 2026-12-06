import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import type { Pool } from "@/shared/database/mysql";

import { stockDecision } from "@/shared/utils/stock";
import { stockInputSchema } from "@/shared/types/stock";
import { withStockLock } from "@/shared/database/stock";
import { availabilityResponse, checkoutResponse, commerceDependencies } from "@/shared/services/public-commerce";

const input = { variantId: "variant_test", quantity: 2 };
const observation = { productId: "prod_test", variantId: input.variantId, quantity: 2, manageInventory: true, available: true };
const decision = (patch = {}, physical = true, eligible = true) => stockDecision(input, { ...observation, ...patch }, physical, eligible, "2026-11-28T12:00:00Z");

test("stock eligibility distinguishes zero, insufficient, unknown, untracked, disabled and digital", () => {
  assert.equal(decision().canOrder, true);
  for (const [patch, state] of [
    [{ quantity: 0 }, "out_of_stock"], [{ quantity: 1 }, "insufficient_stock"],
    [{ quantity: null }, "unknown"], [{ quantity: -1 }, "unknown"],
    [{ quantity: 1.5 }, "unknown"], [{ manageInventory: false }, "untracked"],
    [{ available: false }, "unavailable"],
  ] as const) {
    assert.equal(decision(patch).state, state);
    assert.equal(decision(patch).canOrder, false);
  }
  assert.equal(decision({}, true, false).canOrder, false);
  assert.equal(decision({ manageInventory: false, quantity: null }, false).canOrder, true);
  for (const quantity of [0, -1, 1.2, 10001, NaN]) assert.equal(stockInputSchema.safeParse({ ...input, quantity }).success, false);
});

test("availability validates input and fails closed without leaking errors", async (t) => {
  t.mock.method(commerceDependencies, "rateLimit", async () => true);
  t.mock.method(commerceDependencies, "availability", async () => decision());
  const request = (query: string) => new Request(`https://shop.test/api/stock/availability?${query}`);
  assert.equal((await availabilityResponse(request("variantId=variant_test&quantity=2"))).status, 200);
  assert.equal((await availabilityResponse(request("variantId=variant_test&quantity=-1"))).status, 400);
  t.mock.method(commerceDependencies, "availability", async () => { throw new Error("private-provider-token"); });
  const failed = await availabilityResponse(request("variantId=variant_test&quantity=2"));
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get("cache-control"), "no-store");
  const body = await failed.json();
  assert.equal(body.canOrder, false);
  assert.equal(body.stale, true);
  assert.ok(!JSON.stringify(body).includes("private-provider-token"));
});

test("checkout rejects stock/origin tampering, deduplicates and never retries uncertain creation", async (t) => {
  const oldOrigin = process.env.ADMIN_ORIGIN;
  process.env.ADMIN_ORIGIN = "https://shop.test";
  t.after(() => { if (oldOrigin === undefined) delete process.env.ADMIN_ORIGIN; else process.env.ADMIN_ORIGIN = oldOrigin; });
  const receipts = new Map<string, { input_hash: string; state: string; checkout_url: string | null }>();
  const pool = { query: async (sql: string, values: string[]) => {
    const id = values[0];
    if (sql.startsWith("INSERT")) {
      if (receipts.has(id)) return { rowCount: 0, rows: [] };
      receipts.set(id, { input_hash: values[1], state: "pending", checkout_url: null });
      return { rowCount: 1, rows: [{ request_id: id }] };
    }
    if (sql.startsWith("SELECT")) return { rows: [receipts.get(id)] };
    const row = receipts.get(id)!;
    if (sql.includes("state='complete'")) { row.state = "complete"; row.checkout_url = values[1]; }
    else row.state = sql.includes("state='rejected'") ? "rejected" : values[1];
    return { rows: [], rowCount: 1 };
  } } as unknown as Pool;
  t.mock.method(commerceDependencies, "pool", () => pool);
  t.mock.method(commerceDependencies, "rateLimit", async () => true);
  let result = decision({ quantity: 0 });
  t.mock.method(commerceDependencies, "availability", async () => result);
  let creations = 0;
  let fail = false;
  t.mock.method(commerceDependencies, "checkout", async () => { creations++; if (fail) throw new Error("lost response"); return "https://checkout.hostinger.com/test"; });
  const request = (id: string, origin = "https://shop.test") => new Request("https://shop.test/api/checkout", { method: "POST", headers: { origin, "idempotency-key": id }, body: JSON.stringify(input) });
  assert.equal((await checkoutResponse(request(randomUUID(), "https://evil.test"))).status, 403);
  assert.equal((await checkoutResponse(request(randomUUID()))).status, 409);
  assert.equal(creations, 0);
  result = decision();
  const id = randomUUID();
  assert.equal((await checkoutResponse(request(id))).status, 200);
  assert.equal((await checkoutResponse(request(id))).status, 200);
  assert.equal(creations, 1);
  const previousEnvironment = process.env.APP_ENV;
  t.after(() => { if (previousEnvironment === undefined) delete process.env.APP_ENV; else process.env.APP_ENV = previousEnvironment; });
  process.env.APP_ENV = previousEnvironment === "production" ? "test" : "production";
  assert.equal((await checkoutResponse(request(id))).status, 422, "a receipt cannot be replayed in the other environment");
  assert.equal(creations, 1);
  if (previousEnvironment === undefined) delete process.env.APP_ENV; else process.env.APP_ENV = previousEnvironment;
  fail = true;
  const uncertain = randomUUID();
  assert.equal((await checkoutResponse(request(uncertain))).status, 503);
  assert.equal((await checkoutResponse(request(uncertain))).status, 503);
  assert.equal(creations, 2);
});

test("stock lock rejects overlap and releases after failure", async () => {
  const global = globalThis as typeof globalThis & { mysqlPool?: Pool };
  const original = global.mysqlPool;
  let locked = false;
  let released = 0;
  global.mysqlPool = { connect: async () => ({ query: async (sql: string) => {
    if (sql.includes("GET_LOCK")) {
      const acquired = !locked;
      if (acquired) locked = true;
      return { rows: [{ locked: acquired }] };
    }
    if (sql.includes("RELEASE_LOCK")) locked = false;
    return { rows: [] };
  }, release: () => { released++; } }) } as unknown as Pool;
  try {
    await assert.rejects(withStockLock("store", "variant", async () => {
      await assert.rejects(withStockLock("store", "variant", async () => "overlap"), /being refreshed/);
      throw new Error("provider outage");
    }), /provider outage/);
    assert.equal(await withStockLock("store", "variant", async () => "fresh"), "fresh");
    assert.equal(locked, false);
    assert.equal(released, 3);
  } finally { global.mysqlPool = original; }
});
