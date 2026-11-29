import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import axios, { AxiosHeaders, AxiosError } from "axios";
import { getPostgresPool, closePostgresPool } from "@/shared/database/postgres";
import { runMigrations } from "@/shared/database/migrations";
import {
  catalogueProduct,
  saveCatalogueProduct,
  saveCatalogueSku,
  adjustCatalogueStock,
  catalogueMovements,
  saveCatalogueImage,
  manageCatalogueImage,
  assignCatalogueCategories,
  listCatalogueProducts,
} from "@/shared/database/catalogue";
import { localStorefrontCatalog } from "@/shared/database/catalogue-storefront";
import { saveCategory, listCategories } from "@/shared/database/categories";
import {
  linkCatalogueVariant,
  syncCatalogueVariant,
  reviewCatalogueVariant,
  createCatalogueRemoteSku,
} from "@/shared/services/catalogue-sync";
import {
  catalogueAvailability,
  checkoutLocalVariant,
} from "@/shared/services/catalogue-availability";
import {
  catalogueImageResponse,
  catalogueImageDependencies,
} from "@/shared/services/catalogue-image";
import type { AdminProduct, AdminVariant } from "@/shared/types/admin";
import type { ProviderOrder } from "@/shared/api/commerce-orders.api";
import {
  automateSavedCatalogue,
  synchronizeCatalogueProduct,
} from "@/shared/services/catalogue-automation";
import {
  paidOrdersQueue,
  decidePaidOrder,
} from "@/shared/services/order-confirmation";
import {
  orderDetails,
  updateRefundProgress,
} from "@/shared/services/order-details";
import { appendOrderEvent } from "@/shared/database/order-history";
import { variantPriceRange } from "@/shared/utils/catalogue-price";

test(
  "isolated catalogue: local CRUD, immutable ledger, sale replay, synchronization, privacy and checkout mapping",
  { skip: process.env.CATALOGUE_TEST_DATABASE !== "1" },
  async (t) => {
    assert.equal(process.env.PGDATABASE, "issu6_catalogue_test");
    const pool = getPostgresPool();
    const oldMappingColumns = (
      await pool.query<{ exists: boolean }>(
        "SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='catalogue_variants' AND column_name='remote_product_id') AS exists",
      )
    ).rows[0].exists;
    const previousMappings = oldMappingColumns
      ? (
          await pool.query(
            "SELECT id,remote_product_id AS external_product,remote_variant_id AS checkout_reference FROM catalogue_variants ORDER BY id",
          )
        ).rows
      : null;
    await runMigrations(pool, new URL("../migrations/", import.meta.url));
    if (previousMappings)
      assert.deepEqual(
        (
          await pool.query(
            "SELECT id,hostinger_product_id AS external_product,checkout_reference_id AS checkout_reference FROM catalogue_variants ORDER BY id",
          )
        ).rows,
        previousMappings,
        "forward-only renaming preserves every existing mapping",
      );
    await pool.query(
      "TRUNCATE order_snapshots,catalogue_products,catalogue_variants,catalogue_images,catalogue_product_categories,catalogue_order_lines,catalogue_provisioning,inventory_movements,catalogue_sync_reviews,product_categories,admin_accounts CASCADE",
    );
    const actor = randomUUID();
    await pool.query(
      "INSERT INTO admin_accounts(id,email,password_hash) VALUES($1,'fixture@example.test','fixture-only')",
      [actor],
    );
    Object.assign(process.env, {
      HOSTINGER_STORE_ID: "store_test",
      HOSTINGER_API_TOKEN: "fixture-only",
      HOSTINGER_SALES_CHANNEL_ID: "scha_test",
      HOSTINGER_STORE_URL: "https://shop.example.test",
    });
    const original = axios.defaults.adapter;
    type Remote = AdminProduct & { variants: AdminVariant[] };
    const remote: Remote = {
      id: "prod_remote",
      title: "Remote pack",
      type: "physical",
      status: "published",
      variants: [
        {
          id: "variant_remote",
          title: "200g",
          sku: "RAISIN-200",
          manage_inventory: true,
          inventory_quantity: 10,
          prices: [
            { currency_code: "inr", amount: 100, sale_amount: null },
            { currency_code: "usd", amount: 300, sale_amount: 250 },
          ],
        },
      ],
    };
    const remotes = new Map<string, Remote>([[remote.id, remote]]);
    const orders: ProviderOrder[] = [];
    let requests = 0,
      patches = 0,
      creates = 0;
    let loseCreate = false,
      losePatch = false,
      outage = false;
    let checkoutVariant = "";
    let attachments = 0;
    let loseAttachment = false;
    let rejectTrackingSetup = false;
    let afterMetadataPatch: (() => Promise<void>) | null = null;
    const attachmentPrimaries: boolean[] = [];
    axios.defaults.adapter = async (config) => {
      requests++;
      if (outage) throw new Error("fixture outage");
      const path = config.url ?? "";
      const body =
        typeof config.data === "string" ? JSON.parse(config.data) : config.data;
      let data: unknown;
      if (config.baseURL?.includes("api-ecommerce.hostinger.com")) {
        const published = [...remotes.values()].filter(
          (p) => p.status === "published",
        );
        if (path.endsWith("/metadata"))
          data = {
            store: {
              default_currency_code: "inr",
              has_payment_methods: true,
              is_test_payment_enabled: false,
            },
          };
        else if (path.endsWith("/checkout")) {
          checkoutVariant = body.items[0].variant_id;
          data = { url: "https://checkout.hostinger.com/fixture" };
        } else if (path.endsWith("/variants")) {
          const variants = published.flatMap((p) =>
            p.variants.map((v) => ({
              ...v,
              title: v.title ?? "Default",
              product_id: p.id,
              is_available: true,
              prices: v.prices.map((price) => ({
                ...price,
                currency: { code: price.currency_code, decimal_digits: 2 },
              })),
            })),
          );
          data = {
            data: variants,
            count: variants.length,
            offset: 0,
            limit: 100,
          };
        } else
          data = {
            data: published.map((p) => ({
              id: p.id,
              title: p.title,
              subtitle: null,
              thumbnail: null,
              type: { value: p.type },
              is_available: true,
              purchasable: true,
              custom_fields: [],
            })),
            count: published.length,
            offset: 0,
            limit: 100,
          };
      } else if (config.baseURL === "https://storage.googleapis.com") {
        assert.equal(config.headers.get("Authorization"), undefined);
        data = {};
      } else if (path.endsWith("/images/upload-url")) {
        data = {
          upload_url:
            "https://storage.googleapis.com/ecommerce-quarantine-euw2/",
          fields: { key: "fixture" },
          object_name: `fixture_${attachments + 1}`,
          max_bytes: 15728640,
        };
      } else if (path.endsWith("/images")) {
        attachments++;
        attachmentPrimaries.push(body.is_thumbnail);
        if (loseAttachment) throw new Error("attachment response lost");
        data = {};
      } else if (path.endsWith("/orders"))
        data = {
          data: orders.map((o) => ({ id: o.id })),
          meta: { total: orders.length, per_page: 20 },
        };
      else if (path.includes("/orders/"))
        data = { data: orders.find((o) => path.endsWith(`/${o.id}`)) };
      else if (path.endsWith("/products/physical")) {
        creates++;
        const id = `prod_created_${creates}`;
        remotes.set(id, {
          id,
          title: body.name,
          type: "physical",
          status: "published",
          variants: [
            {
              id: `variant_created_${creates}`,
              title: "Default",
              sku: null,
              manage_inventory: false,
              inventory_quantity: null,
              prices: [
                {
                  amount: body.price,
                  sale_amount: null,
                  currency_code: body.currency,
                },
              ],
            },
          ],
        });
        if (loseCreate) throw new Error("creation response lost");
        data = { product: { id } };
      } else if (path.endsWith("/variants/batch")) {
        patches++;
        const p = [...remotes.values()].find((p) =>
          path.includes(`/products/${p.id}/`),
        )!;
        const patch = body.variants[0],
          item = p.variants.find((v) => v.id === patch.variant_id)!;
        if (
          (rejectTrackingSetup && !item.manage_inventory) ||
          patch.prices?.some(
            (price: { sale_amount?: number | null }) =>
              price.sale_amount === null,
          )
        ) {
          throw new AxiosError(
            "Rejected fixture setup",
            "ERR_BAD_REQUEST",
            config,
            undefined,
            {
              config,
              data: { message: "The given data was invalid." },
              status: 422,
              statusText: "Unprocessable Entity",
              headers: new AxiosHeaders(),
            },
          );
        }
        Object.assign(item, {
          inventory_quantity: patch.inventory_quantity,
          manage_inventory: patch.manage_inventory,
          sku: patch.sku ?? item.sku,
          ...(patch.prices
            ? {
                prices: patch.prices.map(
                  (price: {
                    currency: string;
                    amount: number;
                    sale_amount?: number | null;
                  }) => ({
                    currency_code: price.currency,
                    amount: price.amount,
                    sale_amount: price.sale_amount ?? null,
                  }),
                ),
              }
            : {}),
        });
        if (losePatch) throw new Error("patch response lost");
        data = {};
      } else if (path.endsWith("/variants")) {
        const p = [...remotes.values()].find((p) =>
          path.includes(`/products/${p.id}/`),
        )!;
        data = {
          data: p.variants,
          meta: { total: p.variants.length, per_page: 20, current_page: 1 },
        };
      } else if (config.method === "patch") {
        Object.assign(
          [...remotes.values()].find((p) => path.endsWith(`/${p.id}`))!,
          {
            title: body.name,
            status: body.status,
            ...(body.description !== undefined
              ? { description: body.description }
              : {}),
          },
        );
        data = {};
        const onPatch = afterMetadataPatch;
        afterMetadataPatch = null;
        if (onPatch) await onPatch();
      } else if (path.endsWith("/products")) {
        const selected = config.params["product_ids[0]"];
        const products = selected
          ? [remotes.get(selected)].filter(Boolean)
          : [...remotes.values()];
        data = {
          data: products,
          meta: { total: products.length, per_page: 20, current_page: 1 },
        };
      } else throw new Error(`Unexpected fixture path ${path}`);
      return {
        config,
        data,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
      };
    };
    try {
      let p = await saveCatalogueProduct(randomUUID(), null, {
        name: "Local raisins",
        description: "Independent details",
        currency: "INR",
        status: "draft",
      });
      // Preserve historical opaque references without exposing them in creation forms.
      await pool.query(
        "UPDATE catalogue_products SET hostinger_catalog_id='catalog_raisins',hostinger_store_id='store_test' WHERE id=$1",
        [p.id],
      );
      p = await saveCatalogueProduct(p.id, p.revision, {
        ...p,
        name: p.name,
      });
      assert.equal(p.hostingerCatalogId, "catalog_raisins");
      assert.equal(p.category_sync_state, "unsupported");
      p = await saveCatalogueSku(p.id, randomUUID(), null, {
        sku: "RAISIN-200",
        label: "200g",
        price: "1.00",
        active: true,
      });
      p = await saveCatalogueSku(p.id, randomUUID(), null, {
        sku: "RAISIN-1000",
        label: "1kg",
        price: "3.00",
        active: true,
      });
      // Preserve explicit legacy coverage alongside the new default policy.
      await pool.query(
        "UPDATE catalogue_variants SET checkout_policy='stock_required' WHERE product_id=$1",
        [p.id],
      );
      assert.equal(requests, 0);
      assert.equal((await localStorefrontCatalog(1, "")).catalog.count, 0);
      await assert.rejects(
        saveCatalogueSku(p.id, randomUUID(), null, {
          sku: "RAISIN-200",
          label: "duplicate",
          price: "1",
          active: true,
        }),
        /already in use/,
      );
      assert.equal(
        (await listCatalogueProducts(1, "RAISIN-1000", "")).meta.total,
        1,
      );
      p = await saveCatalogueImage(
        p.id,
        new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
        "image/png",
      );
      const image = p.images[0],
        context = { params: Promise.resolve({ id: p.images[0].id }) };
      t.mock.method(catalogueImageDependencies, "admin", async () => null);
      assert.equal(
        (
          await catalogueImageResponse(
            new Request(`https://shop.test${image.url}`),
            context,
          )
        ).status,
        404,
      );
      await saveCategory(undefined, {
        name: "Dried fruit",
        slug: "dried-fruit",
      });
      p = await assignCatalogueCategories(p.id, [
        (await listCategories())[0].id,
      ]);
      p = await saveCatalogueProduct(p.id, p.revision, {
        ...p,
        status: "published",
      });
      assert.equal(
        (
          await catalogueImageResponse(
            new Request(`https://shop.test${image.url}`),
            context,
          )
        ).status,
        200,
      );
      const catalogue = (await localStorefrontCatalog(1, "dried-fruit"))
        .catalog;
      assert.equal(catalogue.count, 1);
      assert.equal(catalogue.products[0].variants.length, 2);
      assert.equal(
        variantPriceRange(catalogue.products[0].variants, "inr"),
        "₹1–₹3",
      );
      assert.equal(
        (await localStorefrontCatalog(1, "missing")).catalog.count,
        0,
      );
      assert.equal(requests, 0);
      const order = (
        id: string,
        quantity: number,
        payment_status = "captured",
      ): ProviderOrder => ({
        id,
        status: "completed",
        payment_status,
        currency_code: "inr",
        refunded_total: 0,
        items: [
          {
            id: `line_${id}`,
            variant_id: "variant_remote",
            quantity,
            unit_price: 100,
            returned_quantity: 0,
          },
        ],
      });
      orders.push(order("historical", 2));
      p = await linkCatalogueVariant(
        p.variants[0].id,
        p.variants[0].revision,
        remote.id,
        actor,
      );
      assert.equal(p.variants[0].hostinger_product_id, remote.id);
      assert.equal(
        p.variants[0].checkout_reference_id,
        remote.variants[0].id,
        "internal checkout reference is resolved without operator input",
      );
      assert.equal(
        p.variants[0].on_hand,
        10,
        "historical sales are included in the baseline, not deducted twice",
      );
      p = await syncCatalogueVariant(p.variants[0].id, p.variants[0].revision);
      assert.deepEqual(
        remote.variants[0].prices.find(
          (price) => price.currency_code === "usd",
        ),
        { currency_code: "usd", amount: 300, sale_amount: 250 },
      );
      await assert.rejects(
        linkCatalogueVariant(
          p.variants[1].id,
          p.variants[1].revision,
          remote.id,
          actor,
        ),
        /duplicate key/,
      );
      assert.equal(
        (await catalogueProduct(p.id)).variants[1].on_hand,
        0,
        "a duplicate mapping rolls back its proposed baseline movement",
      );
      remote.variants.push({
        ...remote.variants[0],
        id: "variant_ambiguous",
        sku: "AMBIGUOUS",
      });
      await assert.rejects(
        linkCatalogueVariant(
          p.variants[1].id,
          p.variants[1].revision,
          remote.id,
          actor,
        ),
        /unambiguous checkout item/,
      );
      remote.variants.pop();
      const id = p.variants[0].id;
      orders.push(order("new", 2));
      remote.variants[0].inventory_quantity = 8;
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 2 })).canOrder,
        true,
      );
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 2 })).canOrder,
        true,
      );
      p = await catalogueProduct(p.id);
      assert.equal(p.variants[0].on_hand, 8);
      assert.equal((await catalogueMovements(id)).length, 2);
      await checkoutLocalVariant({ variantId: id, quantity: 2 });
      assert.equal(checkoutVariant, "variant_remote");
      await assert.rejects(
        catalogueAvailability({ variantId: "variant_remote", quantity: 1 }),
      );
      const movement = {
          delta: 5,
          reason: "Supplier receipt",
          requestId: randomUUID(),
        },
        stale = p.variants[0].revision;
      p = await adjustCatalogueStock(id, stale, movement, actor);
      p = await adjustCatalogueStock(id, stale, movement, actor);
      assert.equal(p.variants[0].on_hand, 13);
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 1 })).canOrder,
        false,
      );
      p = await syncCatalogueVariant(id, p.variants[0].revision);
      assert.equal(remote.variants[0].inventory_quantity, 13);
      const before = patches;
      remote.variants[0].inventory_quantity = 12;
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 1 })).canOrder,
        false,
      );
      await assert.rejects(
        syncCatalogueVariant(id, p.variants[0].revision),
        /differs/,
      );
      assert.equal(patches, before);
      p = await catalogueProduct(p.id);
      p = await adjustCatalogueStock(
        id,
        p.variants[0].revision,
        { delta: -1, reason: "Verified discrepancy", requestId: randomUUID() },
        actor,
      );
      p = await reviewCatalogueVariant(
        id,
        p.variants[0].revision,
        "Verified both quantities",
        actor,
      );
      p = await syncCatalogueVariant(id, p.variants[0].revision);
      orders.push(order("pending", 1, "pending"));
      remote.variants[0].inventory_quantity = 11;
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 1 })).canOrder,
        false,
      );
      assert.equal((await catalogueProduct(p.id)).variants[0].on_hand, 12);
      orders[2].payment_status = "captured";
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 1 })).canOrder,
        true,
      );
      orders[2].payment_status = "partially_refunded";
      orders[2].refunded_total = 100;
      orders[2].items[0].returned_quantity = 1;
      remote.variants[0].inventory_quantity = 12;
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 1 })).canOrder,
        false,
      );
      p = await catalogueProduct(p.id);
      assert.equal(
        p.variants[0].on_hand,
        11,
        "refund is not an automatic physical restock",
      );
      p = await adjustCatalogueStock(
        id,
        p.variants[0].revision,
        {
          delta: 1,
          reason: "Inspected returned pack",
          requestId: randomUUID(),
        },
        actor,
      );
      p = await reviewCatalogueVariant(
        id,
        p.variants[0].revision,
        "Return disposition recorded",
        actor,
      );
      p = await syncCatalogueVariant(id, p.variants[0].revision);
      assert.equal(
        (await catalogueAvailability({ variantId: id, quantity: 1 })).canOrder,
        true,
      );
      outage = true;
      await assert.rejects(
        catalogueAvailability({ variantId: id, quantity: 1 }),
      );
      outage = false;
      p = await adjustCatalogueStock(
        id,
        p.variants[0].revision,
        { delta: 1, reason: "Receipt", requestId: randomUUID() },
        actor,
      );
      losePatch = true;
      await assert.rejects(
        syncCatalogueVariant(id, p.variants[0].revision),
        /could not be confirmed/,
      );
      losePatch = false;
      p = await catalogueProduct(p.id);
      const count = patches;
      assert.equal(p.variants[0].sync_state, "uncertain");
      await assert.rejects(
        syncCatalogueVariant(id, p.variants[0].revision),
        /review/,
      );
      assert.equal(patches, count);
      p = await reviewCatalogueVariant(
        id,
        p.variants[0].revision,
        "Confirmed lost response",
        actor,
      );
      p = await syncCatalogueVariant(id, p.variants[0].revision);
      p = await createCatalogueRemoteSku(
        p.variants[1].id,
        p.variants[1].revision,
      );
      assert.equal(creates, 1);
      assert.ok(p.variants[1].checkout_reference_id);
      p = await saveCatalogueSku(p.id, randomUUID(), null, {
        sku: "UNCERTAIN",
        label: "Uncertain",
        price: "4",
        active: true,
      });
      const third = p.variants[2];
      loseCreate = true;
      await assert.rejects(
        createCatalogueRemoteSku(third.id, third.revision),
        /could not be confirmed/,
      );
      await assert.rejects(
        createCatalogueRemoteSku(third.id, third.revision),
        /earlier creation/,
      );
      assert.equal(creates, 2);
      await assert.rejects(
        adjustCatalogueStock(
          id,
          p.variants[0].revision,
          { delta: -999, reason: "Invalid", requestId: randomUUID() },
          actor,
        ),
        /negative/,
      );
      await assert.rejects(
        pool.query(
          "UPDATE inventory_movements SET reason='tamper' WHERE variant_id=$1",
          [id],
        ),
        /immutable/,
      );
      await assert.rejects(
        pool.query("DELETE FROM inventory_movements WHERE variant_id=$1", [id]),
        /immutable/,
      );
      const history = await catalogueMovements(id);
      const sequence = (
        await pool.query<{ id: string }>(
          "SELECT id FROM inventory_movements WHERE variant_id=$1 ORDER BY posting_sequence DESC LIMIT 50",
          [id],
        )
      ).rows.map((row) => row.id);
      assert.deepEqual(
        history.map((row) => row.id),
        sequence,
      );
      p = await manageCatalogueImage(p.id, image.id, "remove");
      assert.equal(p.images.length, 0);
      p = await saveCatalogueProduct(p.id, p.revision, {
        ...p,
        status: "archived",
      });
      assert.equal((await localStorefrontCatalog(1, "")).catalog.count, 0);
      await assert.rejects(
        checkoutLocalVariant({ variantId: id, quantity: 1 }),
        /changed/,
      );

      // Automatic local-first flow: no provider IDs supplied by the operator.
      loseCreate = false;
      let automatic = await automateSavedCatalogue(
        await saveCatalogueProduct(randomUUID(), null, {
          name: "Almonds",
          description: "Premium almonds",
          currency: "INR",
          status: "draft",
        }),
      );
      assert.equal(automatic.category_sync_state, "unsupported");
      assert.equal(automatic.automation_state, "partial");
      const autoId = randomUUID();
      const autoInput = {
        sku: "ALMOND-500",
        label: "500g",
        price: "299",
        active: true,
      };
      const createCount = creates;
      rejectTrackingSetup = true;
      automatic = await automateSavedCatalogue(
        await saveCatalogueSku(automatic.id, autoId, null, autoInput),
        autoId,
      );
      assert.equal(creates, createCount + 1);
      assert.equal(automatic.variants[0].hostinger_product_id, null);
      assert.equal(automatic.variants[0].checkout_reference_id, null);
      assert.equal(automatic.variants[0].creation_state, "complete");
      assert.ok(
        automatic.variants[0].created_product_id,
        "confirmed creation remains visible even when tracking setup is rejected",
      );
      assert.equal(automatic.automation_state, "review");
      rejectTrackingSetup = false;
      automatic = await synchronizeCatalogueProduct(automatic.id, autoId);
      assert.equal(
        creates,
        createCount + 1,
        "setup continuation uses its durable product ID instead of creating another product",
      );
      assert.equal(automatic.variants[0].sync_state, "synced");
      const autoRemote = remotes.get(
        automatic.variants[0].hostinger_product_id!,
      )!;
      assert.equal(autoRemote.title, "Almonds - 500g");
      assert.equal(autoRemote.status, "draft");
      assert.equal(autoRemote.variants[0].manage_inventory, false);
      assert.equal(autoRemote.variants[0].inventory_quantity, 0);
      assert.equal(autoRemote.variants[0].sku, "ALMOND-500");
      automatic = await automateSavedCatalogue(
        await saveCatalogueSku(automatic.id, autoId, null, autoInput),
        autoId,
      );
      assert.equal(
        creates,
        createCount + 1,
        "replayed variant save reuses the confirmed product",
      );
      assert.equal(automatic.variants.length, 1);
      automatic = await automateSavedCatalogue(
        await adjustCatalogueStock(
          autoId,
          automatic.variants[0].revision,
          {
            delta: 7,
            reason: "Initial receipt",
            requestId: randomUUID(),
          },
          actor,
        ),
        autoId,
      );
      assert.equal(autoRemote.variants[0].inventory_quantity, 7);
      automatic = await automateSavedCatalogue(
        await saveCatalogueProduct(automatic.id, automatic.revision, {
          ...automatic,
          name: "Roasted Almonds",
          status: "published",
        }),
      );
      assert.equal(autoRemote.title, "Roasted Almonds - 500g");
      assert.equal(autoRemote.status, "published");
      automatic = await automateSavedCatalogue(
        await saveCatalogueSku(
          automatic.id,
          autoId,
          automatic.variants[0].revision,
          {
            ...autoInput,
            label: "Family pack",
            price: "349",
          },
        ),
        autoId,
      );
      assert.equal(autoRemote.title, "Roasted Almonds - Family pack");
      assert.equal(autoRemote.variants[0].prices[0].amount, 34900);
      const imageBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
      // Queue four images locally; one bounded pass copies only three.
      for (let n = 0; n < 4; n++)
        automatic = await saveCatalogueImage(
          automatic.id,
          imageBytes,
          "image/png",
        );
      const beforeImages = attachments;
      automatic = await synchronizeCatalogueProduct(automatic.id);
      assert.equal(attachments, beforeImages + 3);
      assert.equal(automatic.automation_state, "pending");
      assert.deepEqual(attachmentPrimaries.slice(-3), [true, false, false]);
      automatic = await synchronizeCatalogueProduct(automatic.id);
      assert.equal(attachments, beforeImages + 4);
      assert.equal(
        automatic.automation_state,
        "partial",
        "category capability is still missing",
      );
      automatic = await synchronizeCatalogueProduct(automatic.id);
      assert.equal(
        attachments,
        beforeImages + 4,
        "confirmed images never upload twice",
      );
      automatic = await saveCatalogueImage(
        automatic.id,
        imageBytes,
        "image/png",
      );
      loseAttachment = true;
      automatic = await synchronizeCatalogueProduct(automatic.id);
      assert.equal(
        automatic.images.length,
        5,
        "attachment uncertainty preserves local gallery",
      );
      assert.equal(automatic.automation_state, "review");
      assert.equal(attachments, beforeImages + 5);
      loseAttachment = false;
      automatic = await synchronizeCatalogueProduct(automatic.id);
      assert.equal(
        attachments,
        beforeImages + 5,
        "uncertain attachments do not retry blindly",
      );
      const removed = automatic.images[0].id;
      automatic = await automateSavedCatalogue(
        await manageCatalogueImage(automatic.id, removed, "remove"),
      );
      assert.equal(automatic.images.length, 4);
      assert.equal(automatic.automation_state, "review");
      assert.equal(
        (
          await pool.query(
            "SELECT 1 FROM catalogue_image_copies WHERE image_id=$1",
            [removed],
          )
        ).rowCount,
        1,
      );
      assert.match(automatic.automation_error!, /review/);
      outage = true;
      const offlineVariantId = randomUUID();
      automatic = await automateSavedCatalogue(
        await saveCatalogueSku(automatic.id, offlineVariantId, null, {
          sku: "ALMOND-OFFLINE",
          label: "Offline pack",
          price: "10",
          active: true,
        }),
        offlineVariantId,
      );
      assert.ok(
        automatic.variants.some((v) => v.id === offlineVariantId),
        "provider failure preserves the local save",
      );
      assert.equal(automatic.automation_state, "review");
      const afterOffline = creates;
      outage = false;
      automatic = await synchronizeCatalogueProduct(
        automatic.id,
        offlineVariantId,
      );
      assert.equal(
        creates,
        afterOffline,
        "unknown creation outcome cannot issue a duplicate",
      );
      const offline = automatic.variants.find(
        (v) => v.id === offlineVariantId,
      )!;
      assert.equal(offline.sync_state, "uncertain");
      // Scope protection applies before any network operation, including uncertain legacy receipts.
      process.env.HOSTINGER_STORE_ID = "another_store";
      const beforeStoreChange = requests;
      await assert.rejects(
        createCatalogueRemoteSku(offline.id, offline.revision),
        /another or unknown store/,
      );
      assert.equal(requests, beforeStoreChange);
      process.env.HOSTINGER_STORE_ID = "store_test";

      let batch = await saveCatalogueProduct(randomUUID(), null, {
        name: "Cashews",
        description: "Batch continuation",
        currency: "INR",
        status: "draft",
      });
      for (let n = 0; n < 5; n++)
        batch = await saveCatalogueSku(batch.id, randomUUID(), null, {
          sku: `CASHEW-${n}`,
          label: `${n + 1}kg`,
          price: "100",
          active: true,
        });
      const beforeBatch = creates;
      batch = await synchronizeCatalogueProduct(batch.id);
      assert.equal(creates, beforeBatch + 3);
      assert.equal(batch.automation_state, "pending");
      batch = await synchronizeCatalogueProduct(batch.id);
      assert.equal(
        creates,
        beforeBatch + 5,
        "continuation reaches later variants instead of repeating the first batch",
      );
      assert.ok(batch.variants.every((v) => v.sync_state === "synced"));
      assert.equal(batch.automation_state, "partial");
      batch = await saveCatalogueProduct(batch.id, batch.revision, {
        ...batch,
        name: "Cashews edited",
      });
      afterMetadataPatch = async () => {
        const latest = await catalogueProduct(batch.id);
        await saveCatalogueProduct(latest.id, latest.revision, {
          ...latest,
          name: "Cashews newest",
        });
      };
      batch = await synchronizeCatalogueProduct(batch.id);
      assert.equal(batch.name, "Cashews newest");
      assert.notEqual(
        batch.variants[0].sync_state,
        "synced",
        "an older network response cannot certify a newer edit",
      );
      assert.notEqual(batch.automation_state, "partial");
      delete process.env.HOSTINGER_API_TOKEN;
      const localOnlyId = randomUUID();
      automatic = await automateSavedCatalogue(
        await saveCatalogueSku(automatic.id, localOnlyId, null, {
          sku: "ALMOND-LOCAL-ONLY",
          label: "Local only",
          price: "10",
          active: true,
        }),
        localOnlyId,
      );
      assert.ok(automatic.variants.some((v) => v.id === localOnlyId));
      assert.match(automatic.automation_error!, /configuration is missing/);
      process.env.HOSTINGER_API_TOKEN = "fixture-only";

      // Payment-first policy: zero stock remains orderable, but payment does not allocate stock.
      automatic = await catalogueProduct(automatic.id);
      automatic = await automateSavedCatalogue(
        await adjustCatalogueStock(
          autoId,
          automatic.variants.find((v) => v.id === autoId)!.revision,
          {
            delta: -7,
            reason: "Fixture zero-stock policy",
            requestId: randomUUID(),
          },
          actor,
        ),
        autoId,
      );
      assert.equal(automatic.variants.find((v) => v.id === autoId)!.on_hand, 0);
      const zero = await catalogueAvailability({
        variantId: autoId,
        quantity: 50,
      });
      assert.equal(zero.canOrder, true);
      assert.equal(zero.state, "awaiting_confirmation");
      assert.equal(
        await checkoutLocalVariant({ variantId: autoId, quantity: 50 }),
        "https://checkout.hostinger.com/fixture",
      );
      assert.equal(checkoutVariant, autoRemote.variants[0].id);
      autoRemote.variants[0].manage_inventory = true;
      assert.equal(
        (await catalogueAvailability({ variantId: autoId, quantity: 1 }))
          .canOrder,
        false,
        "provider stock enforcement must be disabled before accepting backorders",
      );
      autoRemote.variants[0].manage_inventory = false;
      autoRemote.variants[0].prices[0].amount++;
      assert.equal(
        (await catalogueAvailability({ variantId: autoId, quantity: 1 }))
          .canOrder,
        false,
        "price drift still blocks checkout",
      );
      autoRemote.variants[0].prices[0].amount--;
      const makePaid = (id: string, quantity: number): ProviderOrder => ({
        id,
        status: "pending",
        payment_status: "captured",
        currency_code: "inr",
        refunded_total: 0,
        items: [
          {
            id: `line_${id}`,
            variant_id: autoRemote.variants[0].id,
            quantity,
            unit_price: 34900,
            returned_quantity: 0,
          },
        ],
      });
      const paid = makePaid("paid_confirmation", 3);
      orders.push(paid);
      const queue = await paidOrdersQueue();
      let pendingOrder = queue.find((o) => o.id === paid.id)!;
      assert.equal(pendingOrder.decision, "pending");
      const beforeReview = await catalogueProduct(automatic.id);
      await reviewCatalogueVariant(
        autoId,
        beforeReview.variants.find((v) => v.id === autoId)!.revision,
        "Inventory reviewed without deciding paid order",
        actor,
      );
      pendingOrder = (await paidOrdersQueue()).find((o) => o.id === paid.id)!;
      assert.ok(
        pendingOrder,
        "inventory review must not turn an undecided paid order into a historical baseline",
      );
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        0,
      );
      await assert.rejects(
        decidePaidOrder(
          paid.id,
          pendingOrder.revision,
          "confirmed",
          "Attempt while out of stock",
          actor,
        ),
        /Insufficient local stock/,
      );
      automatic = await catalogueProduct(automatic.id);
      await automateSavedCatalogue(
        await adjustCatalogueStock(
          autoId,
          automatic.variants.find((v) => v.id === autoId)!.revision,
          {
            delta: 5,
            reason: "Stock for paid orders",
            requestId: randomUUID(),
          },
          actor,
        ),
        autoId,
      );
      await assert.rejects(
        decidePaidOrder(
          paid.id,
          pendingOrder.revision,
          "confirmed",
          "Stale stock review",
          actor,
        ),
        /changed/,
      );
      pendingOrder = (await paidOrdersQueue()).find((o) => o.id === paid.id)!;
      const decision = await decidePaidOrder(
        paid.id,
        pendingOrder.revision,
        "confirmed",
        "Stock and delivery confirmed",
        actor,
      );
      assert.equal(decision.decision, "confirmed");
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        2,
      );
      assert.equal(
        autoRemote.variants[0].inventory_quantity,
        5,
        "untracked provider mirror is not decremented by payment or local confirmation",
      );
      await decidePaidOrder(
        paid.id,
        pendingOrder.revision,
        "confirmed",
        "Replay",
        actor,
      );
      await paidOrdersQueue();
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        2,
        "payment replay and repeated confirmation allocate only once",
      );
      assert.equal(
        (await catalogueAvailability({ variantId: autoId, quantity: 100 }))
          .canOrder,
        true,
      );
      const reject = makePaid("paid_rejected", 10);
      orders.push(reject);
      const rejection = (await paidOrdersQueue()).find(
        (o) => o.id === reject.id,
      )!;
      await decidePaidOrder(
        reject.id,
        rejection.revision,
        "rejected",
        "Unable to supply; refund reviewed separately",
        actor,
      );
      await paidOrdersQueue();
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        2,
      );
      assert.equal(
        reject.payment_status,
        "captured",
        "local rejection never cancels or refunds a payment",
      );
      reject.refunded_total = 34900;
      await assert.rejects(
        decidePaidOrder(
          reject.id,
          rejection.revision,
          "confirmed",
          "Invalid refund confirmation",
          actor,
        ),
        /payment, cancellation or return review/,
      );
      const changedOrder = makePaid("paid_changed", 1);
      orders.push(changedOrder);
      const changedSnapshot = (await paidOrdersQueue()).find(
        (o) => o.id === changedOrder.id,
      )!;
      changedOrder.items[0].quantity = 2;
      await assert.rejects(
        decidePaidOrder(
          changedOrder.id,
          changedSnapshot.revision,
          "confirmed",
          "Stale quantity",
          actor,
        ),
        /items changed/,
      );
      const multi = makePaid("paid_multi", 2);
      multi.items.push({ ...multi.items[0], id: "line_paid_multi_second" });
      orders.push(multi);
      let multiple = (await paidOrdersQueue()).find((o) => o.id === multi.id)!;
      await assert.rejects(
        decidePaidOrder(
          multi.id,
          multiple.revision,
          "confirmed",
          "Combined quantity check",
          actor,
        ),
        /Insufficient local stock/,
      );
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        2,
        "a multi-line order never partially allocates",
      );
      automatic = await catalogueProduct(automatic.id);
      await adjustCatalogueStock(
        autoId,
        automatic.variants.find((v) => v.id === autoId)!.revision,
        { delta: 3, reason: "Multi-line receipt", requestId: randomUUID() },
        actor,
      );
      multiple = (await paidOrdersQueue()).find((o) => o.id === multi.id)!;
      const overlap = await Promise.allSettled([
        decidePaidOrder(
          multi.id,
          multiple.revision,
          "confirmed",
          "First confirmation",
          actor,
        ),
        decidePaidOrder(
          multi.id,
          multiple.revision,
          "confirmed",
          "Concurrent confirmation",
          actor,
        ),
      ]);
      assert.ok(overlap.some((result) => result.status === "fulfilled"));
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        1,
        "concurrent confirmation allocates the combined quantity once",
      );
      const appliedLines = (
        await pool.query(
          "SELECT count(*)::int AS count FROM inventory_movements WHERE reference LIKE $1",
          [`sale:store_test:${multi.id}:%`],
        )
      ).rows[0].count;
      assert.equal(appliedLines, 2);

      const noPaymentNeeded = makePaid("settled_not_required", 1);
      noPaymentNeeded.payment_status = "not_required";
      noPaymentNeeded.status = "completed";
      noPaymentNeeded.total = 34900;
      noPaymentNeeded.paid_total = 34900;
      orders.push(noPaymentNeeded);
      const settled = (await paidOrdersQueue()).find(
        (o) => o.id === noPaymentNeeded.id,
      )!;
      assert.equal(settled.paymentReady, true);
      assert.equal(settled.items[0].needsReview, false);
      assert.equal(
        settled.decision,
        "pending",
        "import never silently confirms an eligible order",
      );
      const settledDecision = await decidePaidOrder(
        settled.id,
        settled.revision,
        "confirmed",
        "Full paid total verified",
        actor,
      );
      assert.equal(settledDecision.decision, "confirmed");
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        0,
      );
      await decidePaidOrder(
        settled.id,
        settled.revision,
        "confirmed",
        "Replay",
        actor,
      );
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        0,
      );
      const unpaidNotRequired = makePaid("unpaid_not_required", 1);
      unpaidNotRequired.payment_status = "not_required";
      unpaidNotRequired.total = 34900;
      unpaidNotRequired.paid_total = 0;
      orders.push(unpaidNotRequired);
      const heldPayment = (await paidOrdersQueue()).find(
        (o) => o.id === unpaidNotRequired.id,
      )!;
      assert.equal(heldPayment.paymentReady, false);
      assert.equal(heldPayment.items[0].needsReview, true);
      await assert.rejects(
        decidePaidOrder(
          heldPayment.id,
          heldPayment.revision,
          "confirmed",
          "Must remain unpaid",
          actor,
        ),
        /payment, cancellation or return review/,
      );

      const refundOrder = makePaid("refund_followup", 2);
      Object.assign(refundOrder, {
        total: 69800,
        paid_total: 69800,
        display_id: 1001,
        created_at: "2026-11-29T10:00:00Z",
        fulfillment_status: "not_fulfilled",
        customer_email: "private-customer@example.test",
        shipping_address: {
          name: "Fixture customer",
          address_1: "Private fixture address",
          city: "Fixture city",
          phone: "fixture-phone",
        },
        fulfillments: [
          { id: "fulfillment_fixture", created_at: "2026-11-29T10:05:00Z" },
        ],
      });
      orders.push(refundOrder);
      const refundReview = (await paidOrdersQueue()).find(
        (o) => o.id === refundOrder.id,
      )!;
      const stockBeforeRefund = (
        await catalogueProduct(automatic.id)
      ).variants.find((v) => v.id === autoId)!.on_hand;
      await decidePaidOrder(
        refundOrder.id,
        refundReview.revision,
        "rejected",
        "Cannot supply requested quantity",
        actor,
      );
      let detail = await orderDetails(refundOrder.id);
      assert.equal(
        detail.refund.state,
        "requested",
        "rejection opens a refund follow-up without moving money",
      );
      assert.equal(detail.refund.requestedAmount, 69800);
      assert.equal(detail.refund.recordedAmount, 0);
      assert.equal(detail.customer?.email, "private-customer@example.test");
      assert.ok(
        detail.events.some(
          (event) =>
            event.kind === "order_created" &&
            event.occurredAt === "2026-11-29T10:00:00.000Z",
        ),
      );
      assert.ok(
        detail.events.some(
          (event) =>
            event.kind === "order_rejected" &&
            event.details.reason === "Cannot supply requested quantity",
        ),
      );
      assert.ok(
        detail.events.some((event) => event.kind === "refund_requested"),
      );
      assert.ok(
        detail.events.some((event) => event.kind === "shipment_created"),
      );
      const eventCount = detail.timelineTotal;
      detail = await orderDetails(refundOrder.id);
      assert.equal(
        detail.timelineTotal,
        eventCount,
        "unchanged refreshes do not repeat timeline events",
      );
      const stored =
        JSON.stringify(
          (
            await pool.query(
              "SELECT to_jsonb(s) AS value FROM order_snapshots s WHERE order_id=$1",
              [refundOrder.id],
            )
          ).rows,
        ) +
        JSON.stringify(
          (
            await pool.query(
              "SELECT details,summary FROM order_events WHERE order_id=$1",
              [refundOrder.id],
            )
          ).rows,
        );
      assert.doesNotMatch(
        stored,
        /private-customer|Private fixture address|fixture-phone/,
        "contact data is not copied to operational snapshots/history",
      );
      const updates = ["A", "B"].map((suffix) => ({
        orderId: refundOrder.id,
        currency: "INR",
        revision: detail.refund.revision,
        requestId: randomUUID(),
        state: "processing" as const,
        requestedAmount: "698.00",
        recordedAmount: "0.00",
        reference: "",
        reason: `External refund started ${suffix}`,
      }));
      const refundOverlap = await Promise.allSettled(
        updates.map((input) => updateRefundProgress(input, actor)),
      );
      const winner = refundOverlap.findIndex(
        (result) => result.status === "fulfilled",
      );
      assert.ok(winner >= 0);
      assert.equal(
        refundOverlap.filter((result) => result.status === "fulfilled").length,
        1,
      );
      detail = await orderDetails(refundOrder.id, 1, false);
      assert.equal(detail.refund.state, "processing");
      const afterProcessing = detail.timelineTotal;
      const replayRequests = requests;
      await updateRefundProgress(updates[winner], actor);
      assert.equal(
        requests,
        replayRequests,
        "accepted request replay does not issue another provider read",
      );
      assert.equal(
        (await orderDetails(refundOrder.id, 1, false)).timelineTotal,
        afterProcessing,
      );
      await assert.rejects(
        updateRefundProgress(
          { ...updates[winner], reason: "Different replay" },
          actor,
        ),
        /different refund update/,
      );
      await assert.rejects(
        updateRefundProgress(
          {
            ...updates[winner],
            requestId: randomUUID(),
            state: "partially_refunded",
            recordedAmount: "100.00",
            reference: "bank-reference",
          },
          actor,
        ),
        /changed/,
      );
      detail = await updateRefundProgress(
        {
          ...updates[winner],
          revision: detail.refund.revision,
          requestId: randomUUID(),
          state: "partially_refunded",
          recordedAmount: "100.00",
          reference: "bank-partial",
          reason: "Partial refund recorded from bank evidence",
        },
        actor,
      );
      assert.equal(detail.refund.recordedAmount, 10000);
      assert.equal(
        detail.providerRefundedTotal,
        0,
        "operator reports do not fabricate a provider refund",
      );
      await assert.rejects(
        updateRefundProgress(
          {
            ...updates[winner],
            revision: detail.refund.revision,
            requestId: randomUUID(),
            state: "partially_refunded",
            recordedAmount: "50.00",
            reference: "bank-decrease",
          },
          actor,
        ),
        /must not decrease/,
      );
      await assert.rejects(
        updateRefundProgress(
          {
            ...updates[winner],
            revision: detail.refund.revision,
            requestId: randomUUID(),
            state: "refunded",
            requestedAmount: "699.00",
            recordedAmount: "699.00",
            reference: "bank-too-large",
          },
          actor,
        ),
        /exceeds/,
      );
      detail = await updateRefundProgress(
        {
          ...updates[winner],
          revision: detail.refund.revision,
          requestId: randomUUID(),
          state: "refunded",
          recordedAmount: "698.00",
          reference: "bank-complete",
          reason: "Full requested refund recorded externally",
        },
        actor,
      );
      assert.equal(detail.refund.state, "refunded");
      assert.equal(detail.refund.recordedAmount, 69800);
      refundOrder.refunded_total = 10000;
      detail = await orderDetails(refundOrder.id);
      assert.equal(detail.providerRefundedTotal, 10000);
      assert.equal(
        detail.refund.recordedAmount,
        69800,
        "provider observations never rewrite operator evidence",
      );
      assert.ok(
        detail.events.some(
          (event) => event.kind === "provider_refund_observed",
        ),
      );
      assert.equal(
        (await catalogueProduct(automatic.id)).variants.find(
          (v) => v.id === autoId,
        )!.on_hand,
        stockBeforeRefund,
        "refund follow-up and observations do not restock or allocate inventory",
      );
      await assert.rejects(
        pool.query(
          "UPDATE order_events SET summary='rewrite' WHERE order_id=$1",
          [refundOrder.id],
        ),
        /immutable/,
      );
      await assert.rejects(
        pool.query("DELETE FROM order_events WHERE order_id=$1", [
          refundOrder.id,
        ]),
        /immutable/,
      );
      for (let n = 0; n < 30; n++)
        await appendOrderEvent(pool, "store_test", refundOrder.id, {
          key: `fixture-page-${n}`,
          kind: "fixture_note",
          source: "system",
          summary: `Fixture pagination event ${n}`,
        });
      const secondPage = await orderDetails(refundOrder.id, 2, false);
      assert.equal(secondPage.timelinePage, 2);
      assert.ok(secondPage.events.length > 0 && secondPage.events.length <= 25);
      assert.equal(
        new Set(secondPage.events.map((event) => event.id)).size,
        secondPage.events.length,
      );
      outage = true;
      const cached = await orderDetails(refundOrder.id);
      assert.match(cached.refreshError, /Cached/);
      assert.equal(
        cached.customer,
        null,
        "provider outages do not return cached contact data",
      );
      assert.equal(cached.refund.recordedAmount, 69800);
      outage = false;
      process.env.HOSTINGER_STORE_ID = "other_store";
      await assert.rejects(orderDetails(refundOrder.id, 1, false), /not found/);
      process.env.HOSTINGER_STORE_ID = "store_test";
    } finally {
      axios.defaults.adapter = original;
      await closePostgresPool();
    }
  },
);
