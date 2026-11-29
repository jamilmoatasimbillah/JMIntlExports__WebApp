import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import axios, { AxiosHeaders } from "axios";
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
      "TRUNCATE catalogue_products,catalogue_variants,catalogue_images,catalogue_product_categories,catalogue_order_lines,catalogue_provisioning,inventory_movements,catalogue_sync_reviews,product_categories,admin_accounts CASCADE",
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
        Object.assign(item, {
          inventory_quantity: patch.inventory_quantity,
          manage_inventory: patch.manage_inventory,
          sku: patch.sku ?? item.sku,
          prices: patch.prices.map(
            (price: {
              currency: string;
              amount: number;
              sale_amount: number | null;
            }) => ({
              currency_code: price.currency,
              amount: price.amount,
              sale_amount: price.sale_amount,
            }),
          ),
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
          { title: body.name, status: body.status },
        );
        data = {};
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
        hostingerCatalogId: "catalog_raisins",
      });
      assert.equal(p.hostingerCatalogId, "catalog_raisins");
      assert.equal(p.hostinger_store_id, "store_test");
      p = await saveCatalogueProduct(p.id, p.revision, {
        name: p.name,
        description: p.description,
        currency: p.currency,
        status: "draft",
      });
      assert.equal(
        p.hostingerCatalogId,
        "catalog_raisins",
        "older metadata requests do not silently clear the reference",
      );
      await assert.rejects(
        saveCatalogueProduct(randomUUID(), null, {
          name: "Duplicate catalogue",
          description: "",
          currency: "INR",
          status: "draft",
          hostingerCatalogId: "catalog_raisins",
        }),
        /already in use/,
      );
      await assert.rejects(
        saveCatalogueProduct(randomUUID(), null, {
          name: "Invalid reference",
          description: "",
          currency: "INR",
          status: "draft",
          hostingerCatalogId: "../../invalid",
        }),
      );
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
    } finally {
      axios.defaults.adapter = original;
      await closePostgresPool();
    }
  },
);
