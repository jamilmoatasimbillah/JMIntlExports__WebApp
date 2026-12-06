import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

import {
  createMigration,
  readMigrations,
  compareMigrations,
  validateHistory,
  migrationStatus,
  runMigrations,
} from "@/shared/database/migrations";
import { getMysqlPool, closeMysqlPool } from "@/shared/database/mysql";

async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "jm-migrations-"));
  return { directory, url: pathToFileURL(`${directory}/`) };
}

test("migration generator sequences files and rejects invalid names and duplicate versions", async () => {
  const { directory, url } = await fixture();
  try {
    assert.equal(
      await createMigration(url, "initial-schema"),
      "0001_initial_schema.sql",
    );
    assert.equal(await createMigration(url, "add-notes"), "0002_add_notes.sql");
    const files = await readMigrations(url);
    assert.match(files[0].checksum, /^[a-f0-9]{64}$/);
    await assert.rejects(createMigration(url, "../escape"), /lowercase/);
    await writeFile(new URL("0002_duplicate.sql", url), "SELECT 1;");
    await assert.rejects(readMigrations(url), /duplicate/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("history validation detects edits, missing files, unverified legacy rows, and ordering", async () => {
  const { directory, url } = await fixture();
  try {
    await createMigration(url, "initial");
    const files = await readMigrations(url);
    assert.equal(compareMigrations(files, [])[0].state, "pending");
    assert.equal(
      compareMigrations(files, [
        { name: files[0].name, checksum: files[0].checksum },
      ])[0].state,
      "applied",
    );
    assert.throws(
      () =>
        validateHistory(
          compareMigrations(files, [
            { name: files[0].name, checksum: "changed" },
          ]),
        ),
      /changed/,
    );
    assert.throws(
      () =>
        validateHistory(
          compareMigrations(
            [],
            [{ name: files[0].name, checksum: files[0].checksum }],
          ),
        ),
      /missing/,
    );
    const legacy = compareMigrations(files, [
      { name: files[0].name, checksum: null },
    ]);
    assert.throws(() => validateHistory(legacy), /unverified/);
    assert.doesNotThrow(() => validateHistory(legacy, true));
    assert.throws(
      () =>
        validateHistory([
          { name: "0001_old.sql", state: "pending" },
          { name: "0002_new.sql", state: "applied" },
        ]),
      /precedes/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test(
  "isolated database: read-only status, serialized runs, partial DDL failure, drift, and recovery",
  { skip: process.env.MIGRATION_TEST_DATABASE !== "1" },
  async () => {
    assert.equal(process.env.MYSQL_DATABASE, "issu5_migrations_test");
    const pool = getMysqlPool();
    const { directory, url } = await fixture();
    try {
      await pool.query(
        "DROP TABLE IF EXISTS app_migrations, migration_fixture, migration_second",
      );
      await writeFile(
        new URL("0001_initial.sql", url),
        "CREATE TABLE migration_fixture(id integer PRIMARY KEY);",
      );
      assert.equal((await migrationStatus(pool, url))[0].state, "pending");
      assert.equal(
        (
          await pool.query(
            "SELECT table_name AS name FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='app_migrations'",
          )
        ).rows[0]?.name,
        undefined,
      );
      const runs = await Promise.all([
        runMigrations(pool, url),
        runMigrations(pool, url),
      ]);
      assert.equal(runs.flat().length, 1);
      assert.equal((await migrationStatus(pool, url))[0].state, "applied");
      assert.deepEqual(await runMigrations(pool, url), []);
      const original = await readFile(new URL("0001_initial.sql", url), "utf8");
      await writeFile(
        new URL("0001_initial.sql", url),
        original + "\n-- changed",
      );
      await assert.rejects(runMigrations(pool, url), /changed/);
      await writeFile(new URL("0001_initial.sql", url), original);
      await writeFile(
        new URL("0002_second.sql", url),
        "CREATE TABLE migration_second(id integer);",
      );
      await writeFile(
        new URL("0003_invalid.sql", url),
        "SELECT missing_column FROM migration_fixture;",
      );
      await assert.rejects(runMigrations(pool, url), /0003_invalid.sql failed/);
      assert.equal(
        (
          await pool.query(
            "SELECT table_name AS name FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='migration_second'",
          )
        ).rows[0].name,
        "migration_second",
      );
      assert.equal(
        (
          await pool.query(
            "SELECT count(*) AS count FROM app_migrations",
          )
        ).rows[0].count,
        3,
      );
      await assert.rejects(runMigrations(pool, url), /failed/);
      await pool.query("DELETE FROM app_migrations WHERE name IN ('0002_second.sql','0003_invalid.sql')");
      await rm(new URL("0003_invalid.sql", url));
      await rm(new URL("0002_second.sql", url));
      await pool.query(
        "UPDATE app_migrations SET checksum=NULL",
      );
      assert.equal((await migrationStatus(pool, url))[0].state, "unverified");
      await assert.rejects(runMigrations(pool, url), /unverified/);
      assert.deepEqual(await runMigrations(pool, url, true), []);
      assert.equal((await migrationStatus(pool, url))[0].state, "applied");
      await rm(new URL("0001_initial.sql", url));
      await assert.rejects(runMigrations(pool, url), /missing/);
    } finally {
      await closeMysqlPool();
      await rm(directory, { recursive: true, force: true });
    }
  },
);
