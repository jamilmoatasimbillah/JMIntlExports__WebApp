import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import axios, { AxiosHeaders } from "axios";

import { parseAppEnvironment, environmentName, environmentSku, classifyOrder } from "@/shared/utils/app-environment";
import { appEnvironment } from "@/shared/config/app-environment";
import { AdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import { getMysqlPool, closeMysqlPool } from "@/shared/database/mysql";
import { createCatalogueWithSku, catalogueProduct, saveCatalogueProduct, saveCatalogueSku, adjustCatalogueStock, saveCatalogueImage, catalogueMovements, listCatalogueProducts } from "@/shared/database/catalogue";
import { publishDraft } from "@/shared/database/publish-draft";
import { saveDraft, getDraft } from "@/shared/database/drafts";
import { assertRemoteOwnership } from "@/shared/database/remote-environment";
import { saveCategory, listCategories, deleteCategory } from "@/shared/database/categories";
import { reconcileCatalogueOrders, createCatalogueRemoteSku, catalogueSyncDependencies } from "@/shared/services/catalogue-sync";
import { decidePaidOrder } from "@/shared/services/order-confirmation";
import { updateRefundProgress } from "@/shared/services/order-details";
import { catalogueImageResponse } from "@/shared/services/catalogue-image";
import { catalogueAvailability } from "@/shared/services/catalogue-availability";
import { runMigrations } from "@/shared/database/migrations";
import { resetTestDatabase } from "./mysql-fixture";
import type { ProviderOrder } from "@/shared/api/commerce-orders.api";

test("only exact APP_ENV=production selects production; prefixes are canonical, bounded and reserved", () => {
  for (const value of [undefined, "", "test", "development", "PRODUCTION", " production", "production ", "prod"]) assert.equal(parseAppEnvironment(value), "test");
  assert.equal(parseAppEnvironment("production"), "production");
  assert.equal(environmentName("[test] [TEST] Nuts", true), "[TEST] Nuts");
  assert.equal(environmentSku("test-TEST-NUTS", true), "TEST-NUTS");
  assert.throws(() => environmentName("[TEST] Nuts", false));
  assert.throws(() => environmentSku("TEST-NUTS", false));
  assert.throws(() => environmentName("a".repeat(194), true));
  assert.throws(() => environmentSku("a".repeat(26), true));
  assert.throws(() => environmentName("[TEST]", true));
});

test("orders use durable mappings; mixed, unknown and contradictory lines require review", () => {
  const mappings = new Map([["v_test", true], ["v_prod", false]]);
  assert.equal(classifyOrder([{ variant_id: "v_test", title: "Renamed externally" }], mappings), "test");
  assert.equal(classifyOrder([{ variant_id: "v_prod" }], mappings), "production");
  assert.equal(classifyOrder([{ variant_id: "v_test" }, { variant_id: "v_prod" }], mappings), "mixed");
  assert.equal(classifyOrder([{ variant_id: "unknown", title: "[TEST] Looks familiar" }], mappings), "mixed");
  assert.equal(classifyOrder([{ variant_id: "v_prod", sku: "TEST-TAMPERED" }], mappings), "mixed");
  assert.equal(classifyOrder([], mappings), "mixed");
});

test("provider test writes enforce markers and reject production targets before any mutation", async () => {
  const priorEnv = process.env.APP_ENV;
  const priorAdapter = axios.defaults.adapter;
  delete process.env.APP_ENV;
  const writes: { url: string; body: Record<string, unknown> }[] = [];
  axios.defaults.adapter = async (config) => {
    const id = config.params?.["product_ids[0]"] ?? (config.url?.includes("prod_live") ? "prod_live" : "prod_test");
    let data: unknown;
    if (config.method === "get") {
      const variants = config.url?.endsWith("/variants");
      data = { data: variants
        ? [{ id: "v_test", title: "Option", sku: id === "prod_live" ? "LIVE" : "TEST-NUTS", inventory_quantity: 0, manage_inventory: false, prices: [] }]
        : [{ id, title: id === "prod_live" ? "Live nuts" : "[TEST] Nuts", type: "physical", status: "draft" }],
      meta: { current_page: 1, per_page: 25, total: 1 } };
    } else {
      writes.push({ url: config.url ?? "", body: JSON.parse(config.data) });
      data = config.method === "post" ? { product: { id: "prod_new" } } : {};
    }
    return { config, data, status: 200, statusText: "OK", headers: new AxiosHeaders() };
  };
  try {
    const api = new AdminCatalogueApi("fixture", "store_test");
    await api.create({ name: "Nuts", description: "", price: 100, currency: "inr" });
    assert.equal(writes[0].body.name, "[TEST] Nuts");
    await api.update("prod_test", { name: "Removed tag", status: "draft" });
    assert.equal(writes[1].body.name, "[TEST] Removed tag");
    await api.updateVariant("prod_test", { variant_id: "v_test", sku: "REMOVED" });
    assert.equal((writes[2].body.variants as {sku: string}[])[0].sku, "TEST-REMOVED");
    const beforeOversize = writes.length;
    await assert.rejects(api.updateVariant("prod_test", { variant_id: "v_test", sku: "A".repeat(26) }), /30 characters/);
    assert.equal(writes.length, beforeOversize, "oversize prefixed SKUs never reach provider writes");
    const count = writes.length;
    await assert.rejects(api.update("prod_live", { name: "Try overwrite", status: "draft" }), /different application environment/);
    await assert.rejects(api.updateVariant("prod_live", { variant_id: "v_test", inventory_quantity: 1 }), /different application environment/);
    await assert.rejects(api.uploadImage("prod_live", new File(["x"], "x.png"), true), /different application environment/);
    assert.equal(writes.length, count);
    process.env.APP_ENV = "production";
    await assert.rejects(api.update("prod_test", { name: "Promote", status: "published" }), /different application environment/);
    assert.equal(writes.length, count);
  } finally {
    axios.defaults.adapter = priorAdapter;
    if (priorEnv === undefined) delete process.env.APP_ENV; else process.env.APP_ENV = priorEnv;
  }
});

test("isolated APP_ENV ownership survives mode switches, blocks forged writes and holds mixed orders", { skip: process.env.APP_ENV_DATABASE_TEST !== "1" }, async () => {
  assert.equal(process.env.MYSQL_DATABASE, "issu6_catalogue_test");
  const pool = getMysqlPool();
  const prior = process.env.APP_ENV;
  const actor = randomUUID();
  Object.assign(process.env, { HOSTINGER_STORE_ID: "store_test" });
  const productInput = { name: "Nuts", description: "", currency: "INR", status: "draft" };
  const skuInput = { sku: "NUTS", label: "100g", price: "1", active: true };
  try {
    await resetTestDatabase(pool);
    await pool.query("INSERT INTO admin_accounts(id,email,password_hash) VALUES($1,'fixture@example.test','fixture')", [actor]);
    process.env.APP_ENV = "production";
    const production = await createCatalogueWithSku(productInput, skuInput);
    await saveCategory(undefined, { name: "Live category", slug: "live" });
    const prodCategory = (await listCategories())[0];
    const prodDraft = await saveDraft(randomUUID(), null, { ...productInput, price: "1" });
    delete process.env.APP_ENV;
    assert.equal(appEnvironment(), "test");
    const testing = await createCatalogueWithSku(productInput, skuInput);
    assert.equal(testing.is_test, true);
    assert.equal(testing.name, "[TEST] Nuts");
    assert.equal(testing.variants[0].sku, "TEST-NUTS");
    assert.equal(testing.variants[0].is_test, true);
    const changed = await saveCatalogueProduct(testing.id, testing.revision, { ...productInput, name: "Without marker" });
    assert.equal(changed.name, "[TEST] Without marker");
    const edited = await saveCatalogueSku(testing.id, testing.variants[0].id, testing.variants[0].revision, { ...skuInput, sku: "TEST-test-EDITED" });
    assert.equal(edited.variants[0].sku, "TEST-EDITED");
    const draft = await saveDraft(randomUUID(), null, { ...productInput, price: "1" });
    assert.equal(draft.name, "[TEST] Nuts");
    let creations = 0;
    const published: Awaited<ReturnType<AdminCatalogueApi["product"]>> = { id: "prod_legacy_test", title: "[TEST] Nuts", type: "physical", status: "draft", variants: [{ id: "v_legacy_test", title: "Default", sku: null as string | null, inventory_quantity: 0, manage_inventory: false, prices: [] }] };
    published.variants.push({ ...published.variants[0], id: `variant_${"a".repeat(26)}`, sku: null });
    const draftApi = {
      create: async (input: {name: string}) => { creations++; assert.equal(input.name, "[TEST] Nuts"); return published.id; },
      product: async () => published,
      updateVariant: async (_id: string, input: unknown) => {
        const values = input as { variant_id: string; sku: string };
        assert.ok(values.sku.length <= 30);
        published.variants.find((variant) => variant.id === values.variant_id)!.sku = values.sku;
      },
      uploadImage: async () => {},
    };
    await publishDraft(pool, draftApi, draft.id, draft.revision, actor);
    await publishDraft(pool, draftApi, draft.id, draft.revision, actor);
    assert.equal(creations, 1);
    assert.equal(published.variants[0].sku, "TEST-v_legacy_test");
    assert.match(published.variants[1].sku!, /^TEST-DF-[A-Za-z0-9_-]{22}$/);
    assert.equal(published.variants[1].sku!.length, 30);
    await assert.rejects(getDraft(prodDraft.id), /different application environment/);
    await assert.rejects(saveCatalogueProduct(production.id, production.revision, productInput), /different application environment/);
    await assert.rejects(saveCatalogueSku(production.id, production.variants[0].id, production.variants[0].revision, skuInput), /different application environment/);
    await assert.rejects(adjustCatalogueStock(production.variants[0].id, production.variants[0].revision, { delta: 1, reason: "Forged", requestId: randomUUID() }, actor), /different application environment/);
    await assert.rejects(createCatalogueRemoteSku(production.variants[0].id, production.variants[0].revision), /different application environment/);
    await assert.rejects(catalogueProduct(production.id), /different application environment/);
    await assert.rejects(deleteCategory(prodCategory.id), /different application environment/);
    assert.deepEqual((await listCatalogueProducts(1, "", "")).data.map((p) => p.id), [testing.id]);
    await pool.query("UPDATE catalogue_products SET is_test=false WHERE id=$1", [testing.id]);
    assert.equal((await catalogueProduct(testing.id)).is_test, true);
    await assert.rejects(pool.query("UPDATE catalogue_products SET name='Removed marker' WHERE id=$1", [testing.id]));
    await assert.rejects(pool.query("UPDATE catalogue_variants SET sku='REMOVED' WHERE id=$1", [testing.variants[0].id]));
    await pool.query("UPDATE catalogue_variants SET is_test=false WHERE id=$1", [testing.variants[0].id]);
    assert.equal((await catalogueProduct(testing.id)).variants[0].is_test, true);
    const imageProduct = await saveCatalogueImage(testing.id, new Uint8Array([1]), "image/png");
    process.env.APP_ENV = "production";
    await assert.rejects(catalogueProduct(testing.id), /different application environment/);
    const image = await catalogueImageResponse(new Request("http://localhost/image"), { params: Promise.resolve({id: imageProduct.images[0].id}) });
    assert.equal(image.status, 404);
    await assert.rejects(catalogueAvailability({ variantId: testing.variants[0].id, quantity: 1 }));
    // Durable ownership rejects a legacy editor even when external markers disappear.
    await pool.query("UPDATE catalogue_variants SET store_id='store_test',hostinger_product_id='prod_test',checkout_reference_id='v_test',checkout_policy='stock_required',remote_quantity=10,on_hand=10 WHERE id=$1", [testing.variants[0].id]);
    await pool.query("UPDATE catalogue_variants SET store_id='store_test',hostinger_product_id='prod_live',checkout_reference_id='v_live',checkout_policy='stock_required',remote_quantity=10,on_hand=10 WHERE id=$1", [production.variants[0].id]);
    await assert.rejects(assertRemoteOwnership("prod_test"), /different application environment/);
    delete process.env.APP_ENV;
    const order = (id: string, variants: string[]): ProviderOrder => ({ id, status: "completed", payment_status: "captured", currency_code: "INR", total: variants.length * 100, paid_total: variants.length * 100, refunded_total: 0, items: variants.map((variant_id, i) => ({ id: `${id}_line_${i}`, variant_id, quantity: 1, unit_price: 100, returned_quantity: 0 })) });
    const client = await pool.connect();
    try {
      await reconcileCatalogueOrders(client, "store_test", [order("order_test", ["v_test"]), order("order_live", ["v_live"]), order("order_mixed", ["v_test", "v_live"])]);
      assert.equal((await pool.query("SELECT on_hand FROM catalogue_variants WHERE id=$1", [production.variants[0].id])).rows[0].on_hand, 10);
      assert.equal((await pool.query("SELECT on_hand FROM catalogue_variants WHERE id=$1", [testing.variants[0].id])).rows[0].on_hand, 9);
      assert.deepEqual((await pool.query("SELECT order_id,app_environment FROM order_snapshots ORDER BY order_id")).rows, [{ order_id: "order_mixed", app_environment: "mixed" }, { order_id: "order_test", app_environment: "test" }]);
      assert.equal((await catalogueMovements(testing.variants[0].id)).length, 1);
      // Re-observing does not post twice or release the mixed hold.
      await reconcileCatalogueOrders(client, "store_test", [order("order_test", ["v_test"]), order("order_mixed", ["v_test", "v_live"])]);
      assert.equal((await catalogueMovements(testing.variants[0].id)).length, 1);
    } finally { client.release(); }
    // Both decision buttons are blocked for a mixed admin-confirmation order.
    await pool.query("UPDATE catalogue_variants SET checkout_policy='admin_confirmation' WHERE store_id='store_test'");
    const ordersFactory = catalogueSyncDependencies.orders;
    catalogueSyncDependencies.orders = () => ({ all: async () => [order("order_mixed", ["v_test", "v_live"])] }) as ReturnType<typeof ordersFactory>;
    try {
      for (const decision of ["confirmed", "rejected"] as const) await assert.rejects(decidePaidOrder("order_mixed", "unused", decision, "Review", actor), /Mixed or cross-environment/);
    } finally { catalogueSyncDependencies.orders = ordersFactory; }
    // Refund/decision checks must reject before reaching provider writes.
    await assert.rejects(updateRefundProgress({ orderId: "order_mixed", revision: randomUUID(), requestId: randomUUID(), currency: "INR", state: "requested", requestedAmount: "1", recordedAmount: "0", reference: "", reason: "Review" }, actor), /not found/);
    process.env.APP_ENV = "production";
    const live = await catalogueProduct(production.id);
    assert.equal(live.name, "Nuts");
    assert.equal(live.variants[0].sku, "NUTS");
    assert.equal(live.variants[0].on_hand, 10);
  } finally {
    await closeMysqlPool();
    if (prior === undefined) delete process.env.APP_ENV; else process.env.APP_ENV = prior;
  }
});


test("isolated 0013 upgrade preserves production and backfills legacy test ownership without rewriting history", { skip: process.env.APP_ENV_DATABASE_TEST !== "1" }, async () => {
  assert.equal(process.env.MYSQL_DATABASE, "issu6_catalogue_test");
  const pool = getMysqlPool();
  const directory = await mkdtemp(join(tmpdir(), "jmintl-environment-upgrade-"));
  const migrations = new URL("../migrations/", import.meta.url);
  try {
    await resetTestDatabase(pool, false);
    for (const name of (await readdir(migrations)).filter((name) => /^00(?:0[1-9]|1[0-2])_.*\.sql$/.test(name))) await writeFile(join(directory, name), await readFile(new URL(name, migrations)));
    await runMigrations(pool, pathToFileURL(`${directory}/`));
    const production = randomUUID();
    const testing = randomUUID();
    const variant = randomUUID();
    await pool.query("INSERT INTO catalogue_products(id,name,currency,revision) VALUES($1,'Live nuts','INR',$3),($2,'[test] Legacy test','INR',$3)", [production, testing, randomUUID()]);
    await pool.query("INSERT INTO catalogue_variants(id,product_id,sku,label,price_minor,revision,store_id,hostinger_product_id,checkout_reference_id) VALUES($1,$2,'OLD-SKU','100g',100,$3,'store_test','prod_old','v_old')", [variant, testing, randomUUID()]);
    await pool.query("INSERT INTO inventory_movements(id,variant_id,delta,balance_after,reason,reference) VALUES($1,$2,5,5,'Historical receipt','legacy-receipt')", [randomUUID(), variant]);
    await pool.query("INSERT INTO catalogue_order_lines(store_id,order_id,line_id,variant_id,quantity,unit_price,currency,payment_status,order_status) VALUES('store_test','order_old','line_old',$1,1,100,'INR','captured','completed')", [variant]);
    await pool.query("INSERT INTO order_snapshots(store_id,order_id,revision,provider_status,payment_status,currency,items) VALUES('store_test','order_old',$1,'completed','captured','INR',$2)", [randomUUID(), JSON.stringify([{ id: "line_old", variant_id: "v_old" }])]);
    const before = (await pool.query("SELECT * FROM inventory_movements")).rows;
    assert.deepEqual(await runMigrations(pool, migrations), ["0013_application_environment.sql", "0014_product_anchors.sql"]);
    assert.deepEqual((await pool.query("SELECT * FROM inventory_movements")).rows, before);
    assert.deepEqual((await pool.query("SELECT is_test,name FROM catalogue_products WHERE id=$1", [production])).rows[0], { is_test: false, name: "Live nuts" });
    assert.deepEqual((await pool.query("SELECT is_test,name FROM catalogue_products WHERE id=$1", [testing])).rows[0], { is_test: true, name: "[TEST] Legacy test" });
    const sku = (await pool.query("SELECT is_test,sku FROM catalogue_variants WHERE id=$1", [variant])).rows[0];
    assert.equal(sku.is_test, true);
    assert.equal(sku.sku, `TEST-OLD-SKU-${variant}`);
    assert.equal((await pool.query("SELECT app_environment FROM order_snapshots WHERE order_id='order_old'")).rows[0].app_environment, "test");
    assert.deepEqual(await runMigrations(pool, migrations), []);
  } finally {
    await closeMysqlPool();
    await rm(directory, { recursive: true, force: true });
  }
});
