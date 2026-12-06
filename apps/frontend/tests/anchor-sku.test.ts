import assert from "node:assert/strict";
import { test } from "node:test";

import { anchorSku } from "@/shared/utils/anchor-sku";
import { environmentSku } from "@/shared/utils/app-environment";
import { skuInputSchema } from "@/shared/types/catalogue";

test("anchor SKUs fit Hostinger's 30-character limit while retaining the full UUID", () => {
  const id = "25706e38-41cb-4f0b-b292-15c0c1cd60ea";
  const production = anchorSku(id, false);
  const testing = anchorSku(id, true);
  assert.equal(production.length, 25);
  assert.equal(testing.length, 30);
  assert.equal(testing, `TEST-${production}`);
  assert.equal(anchorSku(id, true), testing);
  assert.match(testing, /^TEST-AN-[A-Za-z0-9_-]{22}$/);
  assert.equal(Buffer.from(production.slice(3), "base64url").toString("hex"), id.replaceAll("-", ""));
  assert.notEqual(anchorSku("25706e38-41cb-4f0b-b292-15c0c1cd60eb", true), testing);
  assert.throws(() => anchorSku("not-a-uuid", true));
});

test("SKU validation counts the TEST- marker and rejects oversize values without truncation", () => {
  assert.equal(environmentSku("A".repeat(30), false), "A".repeat(30));
  assert.throws(() => environmentSku("A".repeat(31), false), /30 characters/);
  assert.equal(environmentSku("A".repeat(25), true), `TEST-${"A".repeat(25)}`);
  assert.throws(() => environmentSku("A".repeat(26), true), /30 characters/);
  assert.equal(environmentSku(`TEST-test-${"A".repeat(25)}`, true), `TEST-${"A".repeat(25)}`);
  assert.equal(skuInputSchema.safeParse({ sku: "A".repeat(31), label: "Pack", price: "1", active: true }).success, false);
});
