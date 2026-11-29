import assert from "node:assert/strict";
import { test } from "node:test";
import { resetTestDatabase } from "./mysql-fixture";
import { randomUUID } from "node:crypto";
import { mkdtemp, copyFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { getMysqlPool, closeMysqlPool } from "@/shared/database/mysql";
import { runMigrations } from "@/shared/database/migrations";

test(
  "isolated upgrade preserves legacy draft pictures and uncertainty states",
  { skip: process.env.GALLERY_UPGRADE_TEST !== "1" },
  async () => {
    assert.equal(process.env.MYSQL_DATABASE, "issu5_gallery_upgrade_test");
    const pool = getMysqlPool();
    const temporary = await mkdtemp(path.join(tmpdir(), "jm-gallery-upgrade-"));
    const latest = new URL("../migrations/", import.meta.url);
    try {
      await resetTestDatabase(pool, false);
      for (const file of [
        "0001_admin_catalogue.sql",
        "0002_product_drafts.sql",
      ])
        await copyFile(new URL(file, latest), path.join(temporary, file));
      await runMigrations(pool, pathToFileURL(temporary + "/"));
      const ids: string[] = [];
      const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      for (const state of ["ready", "uncertain", "uploading"]) {
        const id = randomUUID();
        ids.push(id);
        await pool.query(
          "INSERT INTO product_drafts(id,name,description,price,currency,revision,image_bytes,image_type,image_state) VALUES($1,$2,'','1','inr',$3,$4,'image/png',$2)",
          [id, state, randomUUID(), bytes],
        );
      }
      await runMigrations(pool, latest);
      for (const id of ids) {
        const row = (
          await pool.query(
            "SELECT d.name,i.image_bytes,i.state,i.is_primary FROM product_drafts d JOIN draft_product_images i ON i.draft_id=d.id WHERE d.id=$1",
            [id],
          )
        ).rows[0];
        assert.deepEqual(row.image_bytes, bytes);
        assert.equal(row.state, row.name);
        assert.equal(row.is_primary, true);
      }
      assert.deepEqual(await runMigrations(pool, latest), []);
    } finally {
      await closeMysqlPool();
      await rm(temporary, { recursive: true, force: true });
    }
  },
);
