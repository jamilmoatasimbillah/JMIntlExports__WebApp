import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { mkdtemp, readdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { getMysqlPool, closeMysqlPool } from "@/shared/database/mysql";
import { runMigrations } from "@/shared/database/migrations";
import { saveCatalogueProduct, saveCatalogueSku, saveCatalogueImage, manageCatalogueImage, catalogueProduct } from "@/shared/database/catalogue";
import { synchronizeCatalogueAnchor } from "@/shared/services/catalogue-anchor";
import { synchronizeCatalogueGallery } from "@/shared/services/catalogue-gallery-sync";
import { synchronizeCatalogueProduct } from "@/shared/services/catalogue-automation";
import { catalogueSyncDependencies, linkCatalogueVariant } from "@/shared/services/catalogue-sync";
import { assertRemoteOwnership } from "@/shared/database/remote-environment";
import type { AdminProduct, AdminVariant } from "@/shared/types/admin";
import { resetTestDatabase } from "./mysql-fixture";

test("ISSU-8: anchor upgrade, durable provisioning and parallel primary-picture changes", {
  skip: process.env.ISSU8_DATABASE_TEST !== "1",
}, async (t) => {
  assert.equal(process.env.MYSQL_DATABASE, "issu8_anchor_test");
  const pool = getMysqlPool();
  const originalCatalogue = catalogueSyncDependencies.catalogue;
  const originalOrders = catalogueSyncDependencies.orders;
  const previousStore = process.env.HOSTINGER_STORE_ID;
  process.env.HOSTINGER_STORE_ID = "store_anchor_test";
  const directory = await mkdtemp(join(tmpdir(), "jm-anchor-upgrade-"));
  try {
    await t.test("upgrade retains mappings, opaque references and uncertain deleted-image receipts", async () => {
      await resetTestDatabase(pool, false);
      const migrations = new URL("../migrations/", import.meta.url);
      for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql") && !name.startsWith("0014_")))
        await writeFile(join(directory, name), await readFile(new URL(name, migrations)));
      await runMigrations(pool, pathToFileURL(`${directory}/`));
      const productId = randomUUID(), variantId = randomUUID(), imageId = randomUUID();
      await pool.query("INSERT INTO catalogue_products(id,name,currency,revision,hostinger_store_id,hostinger_catalog_id) VALUES($1,'Legacy','INR',$2,'store_anchor_test','opaque_legacy_reference')", [productId, randomUUID()]);
      await pool.query("INSERT INTO catalogue_variants(id,product_id,sku,label,price_minor,revision,store_id,hostinger_product_id,checkout_reference_id) VALUES($1,$2,'LEGACY','Legacy',100,$3,'store_anchor_test','prod_legacy','variant_legacy')", [variantId, productId, randomUUID()]);
      await pool.query("INSERT INTO catalogue_image_copies(variant_id,image_id,store_id,hostinger_product_id,state,is_primary) VALUES($1,$2,'store_anchor_test','prod_legacy','uncertain',true)", [variantId, imageId]);
      await pool.query("INSERT INTO catalogue_image_copies(variant_id,image_id,store_id,hostinger_product_id,state,is_primary) VALUES($1,$2,'store_anchor_test','prod_legacy','complete',true)", [variantId, randomUUID()]);
      await runMigrations(pool, migrations);
      const saved = await catalogueProduct(productId);
      assert.equal(saved.hostingerCatalogId, "opaque_legacy_reference");
      assert.equal(saved.variants[0].checkout_reference_id, "variant_legacy");
      assert.equal((await pool.query("SELECT state FROM catalogue_remote_images WHERE image_id=$1", [imageId])).rows[0].state, "uncertain");
      assert.equal((await pool.query("SELECT state FROM catalogue_primary_images WHERE product_id=$1", [productId])).rows[0].state, "uncertain", "ambiguous legacy primary selections require review");
      assert.equal((await pool.query("SELECT * FROM catalogue_anchors")).rowCount, 0);
      assert.deepEqual(await runMigrations(pool, migrations), []);
    });
    await resetTestDatabase(pool);
    let creates = 0, loseCreation = false, failSetup = false, failImageTarget = "";
    let gate: Promise<void> | undefined;
    let expectedStarts = 0;
    let started: (() => void) | undefined;
    const uploads: { id: string; primary: boolean; bytes: number[] }[] = [];
    const remotes = new Map<string, AdminProduct & { variants: AdminVariant[] }>();
    const fakeApi = {
      async create(input: { name: string; description: string; price: number; currency: string }) {
        const id = `prod_fixture_${++creates}`;
        remotes.set(id, { id, title: input.name, description: input.description, type: "physical", status: "published", variants: [{ id: `variant_${creates}`, title: "Default", sku: null, inventory_quantity: 0, manage_inventory: false, prices: [{ amount: input.price, sale_amount: null, currency_code: input.currency }] }] });
        if (loseCreation) throw new Error("Creation response lost");
        return id;
      },
      async product(id: string) { return structuredClone(remotes.get(id)!); },
      async update(id: string, input: { name: string; description?: string; status: AdminProduct["status"] }) {
        const product = remotes.get(id)!;
        product.title = input.name;
        product.status = input.status;
        if (input.description !== undefined) product.description = input.description;
      },
      async updateVariant(id: string, input: { variant_id: string; sku?: string; manage_inventory?: boolean; inventory_quantity?: number; prices?: { amount: number; currency: string }[] }) {
        if (failSetup) throw new Error("Setup failed after creation");
        const variant = remotes.get(id)!.variants.find((item) => item.id === input.variant_id)!;
        if (input.sku !== undefined) variant.sku = input.sku;
        if (input.manage_inventory !== undefined) variant.manage_inventory = input.manage_inventory;
        if (input.inventory_quantity !== undefined) variant.inventory_quantity = input.inventory_quantity;
        if (input.prices) variant.prices = input.prices.map((price) => ({ amount: price.amount, currency_code: price.currency, sale_amount: null }));
      },
      async uploadImage(id: string, file: File, primary: boolean) {
        uploads.push({ id, primary, bytes: [...new Uint8Array(await file.arrayBuffer())] });
        if (expectedStarts && uploads.length === expectedStarts) started?.();
        await gate;
        if (id === failImageTarget) throw new Error("Image response lost");
      },
    };
    catalogueSyncDependencies.catalogue = () => fakeApi as unknown as ReturnType<typeof originalCatalogue>;
    catalogueSyncDependencies.orders = () => ({ all: async () => [] }) as unknown as ReturnType<typeof originalOrders>;
    const newProduct = (name: string) => saveCatalogueProduct(randomUUID(), null, { name, description: "Shared description", currency: "INR", status: "draft" });
    let product = await newProduct("Almonds");
    await t.test("one reusable zero-stock draft anchor exists before adding variants", async () => {
      await synchronizeCatalogueAnchor(product.id);
      await synchronizeCatalogueAnchor(product.id);
      product = await catalogueProduct(product.id);
      assert.equal(creates, 1);
      assert.equal(product.anchor_state, "complete");
      const remote = remotes.get(product.anchor_product_id!)!;
      assert.equal(remote.status, "draft");
      assert.equal(remote.variants[0].inventory_quantity, 0);
      assert.equal(remote.variants[0].manage_inventory, true);
      assert.equal(remote.variants[0].sku, `ANCHOR-${product.id}`);
      assert.equal(product.variants.length, 0);
      await assert.rejects(assertRemoteOwnership(remote.id), /local catalogue product/);
      process.env.HOSTINGER_STORE_ID = "another_store";
      await assert.rejects(synchronizeCatalogueAnchor(product.id), /another store/);
      assert.equal(creates, 1);
      process.env.HOSTINGER_STORE_ID = "store_anchor_test";
      product = await saveCatalogueProduct(product.id, product.revision, { ...product, name: "Roasted almonds", description: "Updated shared description" });
      await synchronizeCatalogueAnchor(product.id);
      assert.equal(remote.title, "Roasted almonds");
      assert.equal(remote.description, "Updated shared description");
    });
    await t.test("uncertain creation never duplicates and confirmed IDs resume setup", async () => {
      const uncertain = await newProduct("Uncertain");
      loseCreation = true;
      await assert.rejects(synchronizeCatalogueAnchor(uncertain.id), /could not be confirmed/);
      loseCreation = false;
      const before = creates;
      await assert.rejects(synchronizeCatalogueAnchor(uncertain.id), /duplicate creation is blocked/);
      assert.equal(creates, before);
      const partial = await newProduct("Partial setup");
      failSetup = true;
      await assert.rejects(synchronizeCatalogueAnchor(partial.id), /Setup failed/);
      assert.ok((await catalogueProduct(partial.id)).anchor_product_id);
      failSetup = false;
      const createdBefore = creates;
      await synchronizeCatalogueAnchor(partial.id);
      assert.equal(creates, createdBefore);
      assert.equal((await catalogueProduct(partial.id)).anchor_state, "complete");
    });
    for (let index = 0; index < 5; index++)
      product = await saveCatalogueSku(product.id, randomUUID(), null, { sku: `ALMOND-${index}`, label: `Pack ${index}`, price: "100", active: true });
    product = await synchronizeCatalogueProduct(product.id);
    product = await synchronizeCatalogueProduct(product.id);
    const mappings = product.variants.map((variant) => [variant.hostinger_product_id, variant.checkout_reference_id, variant.sku]);
    await assert.rejects(linkCatalogueVariant(product.variants[0].id, product.variants[0].revision, product.anchor_product_id!, "unused"), /anchor cannot/);
    product = await saveCatalogueImage(product.id, new Uint8Array([1]), "image/png");
    product = await saveCatalogueImage(product.id, new Uint8Array([2]), "image/png");
    await t.test("five variants and the anchor start primary updates before any finishes", async () => {
      let release!: () => void;
      gate = new Promise<void>((resolve) => { release = resolve; });
      const allStarted = new Promise<void>((resolve) => { started = resolve; });
      expectedStarts = uploads.length + 6;
      const operation = synchronizeCatalogueGallery(product.id);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([allStarted, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Primary requests were serialized or limited")), 3000); })]);
        assert.equal(uploads.filter((upload) => upload.primary).length, 6);
      } finally { clearTimeout(timer); release(); gate = undefined; expectedStarts = 0; }
      assert.deepEqual(await operation, { warnings: [], pending: false });
      const before = uploads.length;
      await synchronizeCatalogueGallery(product.id);
      assert.equal(uploads.length, before, "unchanged images do not reattach");
    });
    await t.test("switching an existing image and switching back updates all targets and retains mappings", async () => {
      const originalImage = product.images.find((image) => image.is_primary)!;
      const otherImage = product.images.find((image) => !image.is_primary)!;
      for (const image of [otherImage, originalImage]) {
        const before = uploads.length;
        product = await manageCatalogueImage(product.id, image.id, "main");
        assert.deepEqual(await synchronizeCatalogueGallery(product.id), { warnings: [], pending: false });
        assert.equal(uploads.length, before + 6);
        assert.ok(uploads.slice(before).every((upload) => upload.primary && upload.bytes[0] === (image.id === originalImage.id ? 1 : 2)));
      }
      assert.deepEqual((await catalogueProduct(product.id)).variants.map((variant) => [variant.hostinger_product_id, variant.checkout_reference_id, variant.sku]), mappings);
    });
    await t.test("one failure retains five successes and does not blindly replay attachment", async () => {
      const oldIds = new Set(product.images.map((image) => image.id));
      product = await saveCatalogueImage(product.id, new Uint8Array([3]), "image/png");
      product = await manageCatalogueImage(product.id, product.images.find((image) => !oldIds.has(image.id))!.id, "main");
      failImageTarget = product.variants[4].hostinger_product_id!;
      const before = uploads.length;
      const result = await synchronizeCatalogueGallery(product.id);
      assert.equal(uploads.length, before + 6);
      assert.equal(result.warnings.length, 1);
      assert.match(result.warnings[0], /Pack 4.*could not be confirmed/);
      assert.equal((await pool.query("SELECT * FROM catalogue_primary_images WHERE product_id=$1 AND state='complete'", [product.id])).rowCount, 5);
      failImageTarget = "";
      const after = uploads.length;
      const retry = await synchronizeCatalogueGallery(product.id);
      assert.equal(uploads.length, after);
      assert.equal(retry.warnings.length, 1);
      assert.match(retry.warnings[0], /uncertain/);
    });
    await t.test("test anchors keep permanent markers and reject cross-environment synchronization", async () => {
      const previousEnvironment = process.env.APP_ENV;
      try {
        process.env.APP_ENV = "test";
        const testProduct = await newProduct("Test almonds");
        await synchronizeCatalogueAnchor(testProduct.id);
        const saved = await catalogueProduct(testProduct.id);
        const remote = remotes.get(saved.anchor_product_id!)!;
        assert.match(remote.title, /^\[TEST\]/);
        assert.equal(remote.variants[0].sku, `TEST-ANCHOR-${saved.id}`);
        process.env.APP_ENV = "production";
        await assert.rejects(synchronizeCatalogueAnchor(saved.id), /environment/);
      } finally {
        if (previousEnvironment === undefined) delete process.env.APP_ENV;
        else process.env.APP_ENV = previousEnvironment;
      }
    });
  } finally {
    catalogueSyncDependencies.catalogue = originalCatalogue;
    catalogueSyncDependencies.orders = originalOrders;
    if (previousStore === undefined) delete process.env.HOSTINGER_STORE_ID;
    else process.env.HOSTINGER_STORE_ID = previousStore;
    await rm(directory, { recursive: true, force: true });
    await closeMysqlPool();
  }
});
