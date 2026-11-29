import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import axios, { AxiosHeaders } from "axios";

import { getPostgresPool, closePostgresPool } from "@/shared/database/postgres";
import { withStockLock } from "@/shared/database/stock";
import { checkLegacyAvailability as checkAvailability } from "@/shared/services/stock-availability";
import { listDraftSummaries, getDraft } from "@/shared/database/drafts";

// This suite owns only the named, explicitly opted-in disposable database.
test(
  "isolated ISSU-6 database: stock freshness, provider checks, locks, and paginated receipt-aware drafts",
  { skip: process.env.ISSU6_TEST_DATABASE !== "1" },
  async () => {
    assert.equal(process.env.PGDATABASE, "issu6_test");
    const pool = getPostgresPool();
    const adapter = axios.defaults.adapter;
    process.env.HOSTINGER_API_TOKEN = "fixture-only";
    process.env.HOSTINGER_STORE_ID = "store_test";
    process.env.HOSTINGER_SALES_CHANNEL_ID = "scha_test";
    let quantity: number | null = 2;
    let tracking = true;
    let outage = false;
    const publicProduct = {
      id: "prod_test",
      title: "Fixture",
      subtitle: null,
      thumbnail: null,
      type: { value: "physical" },
      is_available: true,
      purchasable: true,
      custom_fields: [],
    };
    axios.defaults.adapter = async (config) => {
      if (outage) throw new Error("private-provider-failure");
      const variant = {
        id: "variant_test",
        product_id: "prod_test",
        title: "Default",
        sku: null,
        is_available: true,
        manage_inventory: tracking,
        inventory_quantity: quantity,
        prices: [
          {
            amount: 100,
            sale_amount: null,
            currency_code: "inr",
            currency: { code: "inr", decimal_digits: 2 },
          },
        ],
      };
      const manager = config.baseURL?.includes("developers.hostinger.com");
      const data = config.url?.endsWith("/metadata")
        ? {
            store: {
              default_currency_code: "inr",
              has_payment_methods: true,
              is_test_payment_enabled: false,
            },
          }
        : config.url?.endsWith("/variants")
          ? {
              data: [variant],
              count: 1,
              offset: 0,
              limit: 100,
              meta: { total: 1, per_page: 20, current_page: 1 },
            }
          : manager
            ? {
                data: [
                  {
                    id: "prod_test",
                    title: "Fixture",
                    type: "physical",
                    status: "published",
                    variants: [variant],
                  },
                ],
                meta: { total: 1, per_page: 20, current_page: 1 },
              }
            : { data: [publicProduct], count: 1, offset: 0, limit: 100 };
      return {
        config,
        data,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
      };
    };
    try {
      await pool.query(
        "TRUNCATE variant_stock_snapshots, product_drafts, admin_product_creations, admin_accounts CASCADE",
      );
      const input = { variantId: "variant_test", quantity: 2 };
      assert.equal((await checkAvailability(input)).canOrder, true);
      quantity = 0;
      assert.equal((await checkAvailability(input)).state, "out_of_stock");
      const before = (await pool.query("SELECT * FROM variant_stock_snapshots"))
        .rows[0];
      assert.equal(before.available_quantity, 0);
      outage = true;
      await assert.rejects(checkAvailability(input));
      const failed = (await pool.query("SELECT * FROM variant_stock_snapshots"))
        .rows[0];
      assert.equal(failed.refresh_outcome, "failed");
      assert.equal(
        failed.checked_at.toISOString(),
        before.checked_at.toISOString(),
      );
      outage = false;
      quantity = null;
      assert.equal((await checkAvailability(input)).state, "unknown");
      tracking = false;
      assert.equal((await checkAvailability(input)).state, "untracked");
      assert.equal(
        (
          await pool.query(
            "SELECT count(*)::int AS count FROM variant_stock_snapshots",
          )
        ).rows[0].count,
        1,
      );
      await withStockLock("store_test", "variant_test", async () => {
        await assert.rejects(checkAvailability(input), /being refreshed/);
      });
      tracking = true;
      quantity = 5;
      assert.equal((await checkAvailability(input)).canOrder, true);

      const account = randomUUID();
      await pool.query(
        "INSERT INTO admin_accounts(id,email,password_hash) VALUES($1,'fixture@example.test','fixture-only')",
        [account],
      );
      const ids: string[] = [];
      for (let index = 0; index < 27; index++) {
        const id = randomUUID();
        ids.push(id);
        await pool.query(
          "INSERT INTO product_drafts(id,name,price,currency,revision) VALUES($1,$2,'1','inr',$3)",
          [id, `Fixture ${index}`, randomUUID()],
        );
      }
      await pool.query(
        "INSERT INTO admin_product_creations(request_id,account_id,state) VALUES($1,$2,'uncertain')",
        [ids[0], account],
      );
      await pool.query(
        "INSERT INTO admin_product_creations(request_id,account_id,state,product_id) VALUES($1,$2,'complete','prod_live')",
        [ids[1], account],
      );
      assert.equal((await getDraft(ids[0])).publication_started, true);
      assert.equal((await getDraft(ids[0])).product_id, null);
      assert.equal((await getDraft(ids[1])).product_id, "prod_live");
      const all = await listDraftSummaries({
        q: "Fixture",
        state: "all",
        page: 1,
      });
      assert.equal(all.meta.total, 27);
      assert.equal(all.data.length, 25);
      const last = await listDraftSummaries({
        q: "Fixture",
        state: "all",
        page: 99,
      });
      assert.equal(last.meta.current_page, 2);
      assert.equal(last.data.length, 2);
      assert.equal(
        new Set([...all.data, ...last.data].map((row) => row.id)).size,
        27,
      );
      assert.equal(
        (await listDraftSummaries({ q: "Fixture", state: "review", page: 1 }))
          .data[0].id,
        ids[0],
      );
      assert.equal(
        (await listDraftSummaries({ q: "Fixture", state: "live", page: 1 }))
          .data[0].id,
        ids[1],
      );
      assert.equal(
        (await listDraftSummaries({ q: "%", state: "all", page: 1 })).meta
          .total,
        0,
      );
    } finally {
      axios.defaults.adapter = adapter;
      await closePostgresPool();
    }
  },
);
