import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import nextHeaders from "next/headers";
import axios, { AxiosHeaders } from "axios";

import { getPostgresPool, closePostgresPool } from "@/shared/database/postgres";
import { hashPassword, hashToken } from "@/shared/auth/password";
import {
  login,
  logout,
  currentAdmin,
  requireAdmin,
  assertSameOrigin,
} from "@/shared/auth/session";
import {
  listCategories,
  saveCategory,
  assignCategories,
  deleteCategory,
} from "@/shared/database/categories";
import {
  productAction,
  createProductAction,
  updateProductAction,
  updateVariantAction,
  assignCategoriesAction,
} from "@/features/admin/actions";

// Only run against an explicitly opted-in disposable database.
test(
  "isolated database: session lifecycle, authorization, throttling, category integrity, and safe writes",
  { skip: process.env.ADMIN_TEST_DATABASE !== "1" },
  async (t) => {
    assert.equal(process.env.PGDATABASE, "issu5_test");
    const pool = getPostgresPool();
    const jar = new Map<string, string>();
    let origin = "http://localhost:3055";
    let cookieOptions: Record<string, unknown> = {};
    process.env.ADMIN_ORIGIN = origin;
    const cookieJar = {
      get: (name: string) =>
        jar.has(name) ? { name, value: jar.get(name)! } : undefined,
      set: (name: string, value: string, options: Record<string, unknown>) => {
        jar.set(name, value);
        cookieOptions = options;
      },
    };
    t.mock.method(nextHeaders, "cookies", async () => cookieJar);
    t.mock.method(nextHeaders, "headers", async () => new Headers({ origin }));
    const accountId = randomUUID();
    const email = `admin-${randomUUID()}@example.test`;
    const password = "test-password-long-enough";
    const originalAdapter = axios.defaults.adapter;
    process.env.HOSTINGER_API_TOKEN = "fixture-only";
    process.env.HOSTINGER_STORE_ID = "store_test";
    process.env.HOSTINGER_SALES_CHANNEL_ID = "scha_test";

    try {
      await pool.query(
        "TRUNCATE admin_product_creations, admin_login_attempts, admin_sessions, admin_accounts, product_category_links, product_categories CASCADE",
      );
      await pool.query(
        "INSERT INTO admin_accounts(id,email,password_hash) VALUES($1,$2,$3)",
        [accountId, email, await hashPassword(password)],
      );
      await assert.rejects(requireAdmin(), /session has expired/);
      assert.equal((await productAction("prod_test")).ok, false);
      assert.equal(
        (
          await updateProductAction(
            "prod_test",
            "invalid",
            { name: "No", description: "", status: "draft" },
            false,
          )
        ).ok,
        false,
      );
      origin = "https://attacker.example";
      await assert.rejects(assertSameOrigin(), /could not be verified/);
      origin = process.env.ADMIN_ORIGIN;
      await assert.rejects(
        login({ email, password: "wrong" }),
        /Invalid email or password/,
      );
      await login({ email, password });
      assert.equal(cookieOptions.httpOnly, true);
      assert.equal(cookieOptions.sameSite, "lax");
      assert.equal(cookieOptions.maxAge, 8 * 60 * 60);
      const cookie = jar.get("jm_admin")!;
      const stored = await pool.query(
        "SELECT token_hash, expires_at FROM admin_sessions WHERE account_id=$1",
        [accountId],
      );
      assert.equal(stored.rows[0].token_hash, hashToken(cookie));
      assert.notEqual(stored.rows[0].token_hash, cookie);
      assert.equal((await currentAdmin())?.id, accountId);
      await pool.query(
        "UPDATE admin_sessions SET expires_at=now()-interval '1 second'",
      );
      assert.equal(await currentAdmin(), null);
      await login({ email, password });
      assert.notEqual(jar.get("jm_admin"), cookie);

      await saveCategory(undefined, { name: "Nuts", slug: "nuts" });
      await assert.rejects(
        saveCategory(undefined, { name: "Duplicate", slug: "nuts" }),
        /already in use/,
      );
      const category = (await listCategories())[0];
      await assignCategories("prod_test", [category.id]);
      assert.deepEqual((await listCategories())[0].product_ids, ["prod_test"]);
      await assert.rejects(
        assignCategories("prod_test", [randomUUID()]),
        /could not be saved/,
      );
      assert.deepEqual(
        (await listCategories())[0].product_ids,
        ["prod_test"],
        "failed replacement rolls back",
      );
      await saveCategory(category.id, {
        name: "Premium nuts",
        slug: "premium-nuts",
      });
      assert.equal((await listCategories())[0].id, category.id);

      let creates = 0;
      let writes = 0;
      let stock = 10;
      const product = () => ({
        id: "prod_test",
        title: "Fixture",
        type: "physical",
        status: "published",
        variants: [
          {
            id: "variant_test",
            title: "Default",
            sku: null,
            inventory_quantity: stock,
            manage_inventory: true,
            prices: [{ amount: 100, sale_amount: null, currency_code: "inr" }],
          },
        ],
      });
      axios.defaults.adapter = async (config) => {
        let data: unknown;
        if (config.method === "patch") {
          writes++;
          data = {};
        } else if (config.url?.endsWith("/physical")) {
          creates++;
          data = { product: { id: "prod_test" } };
        } else if (config.url?.endsWith("/metadata"))
          data = {
            store: {
              default_currency_code: "inr",
              has_payment_methods: true,
              is_test_payment_enabled: false,
            },
          };
        else if (config.url?.startsWith("/channels/"))
          data = { data: [], count: 0, offset: 0, limit: 12 };
        else if (config.url?.endsWith("/variants"))
          data = {
            data: product().variants,
            meta: { current_page: 1, per_page: 50, total: 1 },
          };
        else
          data = {
            data: [product()],
            meta: { current_page: 1, per_page: 50, total: 1 },
          };
        return {
          data,
          config,
          status: 200,
          statusText: "OK",
          headers: new AxiosHeaders(),
        };
      };
      const loaded = await productAction("prod_test");
      assert.ok(loaded.ok);
      stock = 9;
      const stale = await updateProductAction(
        "prod_test",
        loaded.data.revision,
        { name: "New", description: "", status: "draft" },
        false,
      );
      assert.equal(stale.ok, false);
      assert.equal(writes, 0);
      const staleVariant = await updateVariantAction(
        "prod_test",
        loaded.data.revision,
        {
          id: "variant_test",
          inventoryQuantity: "10",
          manageInventory: true,
          prices: [{ currency: "INR", amount: "1", sale: "" }],
        },
      );
      assert.equal(staleVariant.ok, false);
      assert.equal(writes, 0);
      const requestId = randomUUID();
      const creation = {
        requestId,
        name: "Fixture",
        description: "",
        price: "1",
      };
      assert.ok((await createProductAction(creation)).ok);
      assert.ok((await createProductAction(creation)).ok);
      assert.equal(
        creates,
        1,
        "a durable receipt prevents duplicate remote creation",
      );
      const partial = await assignCategoriesAction("prod_test", [randomUUID()]);
      assert.equal(partial.ok, false);
      assert.equal(
        creates,
        1,
        "failed assignment never repeats product creation",
      );
      await pool.query(
        "INSERT INTO admin_product_creations(request_id,account_id,state) VALUES($1,$2,'uncertain')",
        [randomUUID(), accountId],
      );
      const uncertainId = randomUUID();
      await pool.query(
        "INSERT INTO admin_product_creations(request_id,account_id,state) VALUES($1,$2,'pending')",
        [uncertainId, accountId],
      );
      const uncertain = await createProductAction({
        ...creation,
        requestId: uncertainId,
      });
      assert.equal(uncertain.ok, false);
      if (!uncertain.ok) assert.equal(uncertain.requiresReview, true);
      assert.equal(creates, 1);

      await deleteCategory(category.id);
      assert.equal((await listCategories()).length, 0);
      assert.equal(
        (await pool.query("SELECT 1 FROM product_category_links")).rowCount,
        0,
      );
      const revokedCookie = jar.get("jm_admin")!;
      await logout();
      jar.set("jm_admin", revokedCookie);
      assert.equal(
        await currentAdmin(),
        null,
        "a revoked token cannot be replayed",
      );
      await login({ email, password });
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          "UPDATE admin_accounts SET password_hash=$1 WHERE id=$2",
          [await hashPassword("changed-test-password"), accountId],
        );
        await client.query("DELETE FROM admin_sessions WHERE account_id=$1", [
          accountId,
        ]);
        await client.query("COMMIT");
      } finally {
        client.release();
      }
      assert.equal(
        await currentAdmin(),
        null,
        "password reset invalidates old sessions",
      );
      await pool.query("DELETE FROM admin_login_attempts");
      for (let i = 0; i < 5; i++)
        await assert.rejects(login({ email, password: "wrong" }), /Invalid/);
      await assert.rejects(login({ email, password }), /Too many/);
    } finally {
      axios.defaults.adapter = originalAdapter;
      await closePostgresPool();
    }
  },
);
