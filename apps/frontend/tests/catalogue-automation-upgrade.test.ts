import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { resetTestDatabase } from "./mysql-fixture";

import { getMysqlPool, closeMysqlPool } from "@/shared/database/mysql";
import { runMigrations } from "@/shared/database/migrations";

test(
  "isolated automation upgrade preserves mappings and scopes known receipts without guessing unknown stores",
  {
    skip: process.env.CATALOGUE_AUTOMATION_UPGRADE_DATABASE !== "1",
  },
  async () => {
    assert.equal(process.env.MYSQL_DATABASE, "issu6_catalogue_upgrade_test");
    const pool = getMysqlPool();
    const directory = await mkdtemp(
      join(tmpdir(), "jmintl-automation-upgrade-"),
    );
    const migrations = new URL("../migrations/", import.meta.url);
    try {
      await resetTestDatabase(pool, false);
      for (const name of (await readdir(migrations)).filter((name) =>
        /^000[1-7]_.*\.sql$/.test(name),
      ))
        await writeFile(
          join(directory, name),
          await readFile(new URL(name, migrations)),
        );
      await runMigrations(pool, pathToFileURL(`${directory}/`));
      const product = randomUUID();
      const known = randomUUID();
      const unknown = randomUUID();
      await pool.query(
        "INSERT INTO catalogue_products(id,name,description,currency,status,revision,hostinger_catalog_id,hostinger_store_id) VALUES($1,'Legacy product','','INR','draft',$2,'legacy_catalog','store_legacy')",
        [product, randomUUID()],
      );
      await pool.query(
        "INSERT INTO catalogue_variants(id,product_id,sku,label,price_minor,revision,store_id,hostinger_product_id,checkout_reference_id) VALUES($1,$2,'KNOWN','Known',100,$3,'store_legacy','prod_legacy','checkout_legacy')",
        [known, product, randomUUID()],
      );
      await pool.query(
        "INSERT INTO catalogue_variants(id,product_id,sku,label,price_minor,revision) VALUES($1,$2,'UNKNOWN','Unknown',100,$3)",
        [unknown, product, randomUUID()],
      );
      await pool.query(
        "INSERT INTO catalogue_provisioning(variant_id,state,remote_product_id) VALUES($1,'complete','prod_legacy'),($2,'uncertain',NULL)",
        [known, unknown],
      );

      await pool.query(
        "INSERT INTO catalogue_order_lines(store_id,order_id,line_id,variant_id,quantity,unit_price,currency,payment_status,order_status,applied) VALUES('store_legacy','ord_historical','line_historical',$1,1,100,'INR','captured','pending',true)",
        [known],
      );
      await runMigrations(pool, migrations);
      const policy = (
        await pool.query(
          "SELECT checkout_policy,remote_manages_inventory FROM catalogue_variants WHERE id=$1",
          [known],
        )
      ).rows[0];
      assert.deepEqual(policy, {
        checkout_policy: "admin_confirmation",
        remote_manages_inventory: true,
      });
      assert.equal(
        (
          await pool.query(
            "SELECT confirmation_state FROM catalogue_order_lines WHERE order_id='ord_historical'",
          )
        ).rows[0].confirmation_state,
        "confirmed",
        "already-applied sales are not deducted twice",
      );
      const historicalSnapshot = (
        await pool.query(
          "SELECT provider_created_at,refunded_total FROM order_snapshots WHERE order_id='ord_historical'",
        )
      ).rows[0];
      assert.equal(
        historicalSnapshot.provider_created_at,
        null,
        "upgrade never fabricates provider placement time",
      );
      assert.equal(
        historicalSnapshot.refunded_total,
        null,
        "unknown historical refund amount is not invented as zero",
      );
      const historicalEvents = (
        await pool.query(
          "SELECT kind,source FROM order_events WHERE order_id='ord_historical'",
        )
      ).rows;
      assert.deepEqual(historicalEvents, [
        { kind: "order_imported", source: "migration" },
      ]);
      const receipts = (
        await pool.query(
          "SELECT variant_id,store_id,remote_product_id,state FROM catalogue_provisioning ORDER BY variant_id",
        )
      ).rows;
      assert.deepEqual(
        receipts.find((row) => row.variant_id === known),
        {
          variant_id: known,
          store_id: "store_legacy",
          remote_product_id: "prod_legacy",
          state: "complete",
        },
      );
      assert.deepEqual(
        receipts.find((row) => row.variant_id === unknown),
        {
          variant_id: unknown,
          store_id: null,
          remote_product_id: null,
          state: "uncertain",
        },
      );
      const saved = (
        await pool.query(
          "SELECT hostinger_catalog_id,hostinger_store_id,category_sync_state,automation_state FROM catalogue_products WHERE id=$1",
          [product],
        )
      ).rows[0];
      assert.deepEqual(saved, {
        hostinger_catalog_id: "legacy_catalog",
        hostinger_store_id: "store_legacy",
        category_sync_state: "unsupported",
        automation_state: "pending",
      });
      const mapping = (
        await pool.query(
          "SELECT hostinger_product_id,checkout_reference_id FROM catalogue_variants WHERE id=$1",
          [known],
        )
      ).rows[0];
      assert.deepEqual(mapping, {
        hostinger_product_id: "prod_legacy",
        checkout_reference_id: "checkout_legacy",
      });
      await runMigrations(pool, migrations);
      assert.equal(
        (
          await pool.query(
            "SELECT count(*) AS count FROM catalogue_provisioning",
          )
        ).rows[0].count,
        2,
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
      await closeMysqlPool();
    }
  },
);
