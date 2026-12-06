import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { databaseEngine, migrationSql } from "@/shared/database/migration-dialect";
import { databaseFailureCode, diagnoseMigrations, readMigrations, runMigrations, splitMigrationSql, validateHistory } from "@/shared/database/migrations";
import { recoverInitialMigration } from "@/shared/database/migration-recovery";
import { getMysqlPool, closeMysqlPool } from "@/shared/database/mysql";
import { resetTestDatabase } from "./mysql-fixture";

test("MariaDB migration adaptation preserves MySQL SQL and history guidance distinguishes failed DDL", () => {
  const sql = "CHECK (REGEXP_LIKE(slug, '^[a-z]+$')); ALTER TABLE product_categories DROP CHECK product_categories_chk_1";
  assert.equal(databaseEngine("11.8.9-MariaDB-log"), "mariadb");
  assert.equal(databaseEngine("8.4.8"), "mysql");
  assert.equal(migrationSql(sql, "mysql"), sql);
  assert.match(migrationSql(sql, "mariadb"), /slug REGEXP BINARY/);
  assert.match(migrationSql(sql, "mariadb"), /MODIFY COLUMN name varchar\(255\) NOT NULL/);
  for (const adopt of [false, true]) assert.throws(() => validateHistory([{ name: "0001_initial.sql", state: "failed" }], adopt), /previously failed.*--adopt-legacy cannot repair/);
  assert.equal(databaseFailureCode({ code: "ER_SP_DOES_NOT_EXIST", sqlMessage: "secret" }), " (ER_SP_DOES_NOT_EXIST)");
  assert.equal(databaseFailureCode({ code: "secret-password" }), "");
});

test("isolated MariaDB initial recovery verifies schema/data before completing all migrations", { skip: process.env.MARIADB_MIGRATION_TEST !== "1" }, async () => {
  assert.equal(process.env.MYSQL_DATABASE, "issu7_mariadb_test");
  const pool = getMysqlPool();
  const directory = new URL("../migrations/", import.meta.url);
  try {
    await resetTestDatabase(pool, false);
    const first = (await readMigrations(directory))[0];
    await pool.query("CREATE TABLE app_migrations (name varchar(255) PRIMARY KEY,applied_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),checksum char(64),state varchar(16) NOT NULL DEFAULT 'applying') ENGINE=InnoDB");
    let failure: unknown;
    for (const statement of splitMigrationSql(first.sql)) {
      try { await pool.query(statement); }
      catch (error) { failure = error; break; }
    }
    assert.ok((failure as { code?: string; errno?: number }).code === "ER_SP_DOES_NOT_EXIST" || (failure as { errno?: number }).errno === 1901);
    await pool.query("INSERT INTO app_migrations(name,checksum,state) VALUES($1,$2,'failed')", [first.name, first.checksum]);
    const diagnostic = await diagnoseMigrations(pool, directory);
    assert.equal(diagnostic.engine, "mariadb");
    assert.equal(diagnostic.tables.length, 4);
    await assert.rejects(runMigrations(pool, directory), /previously failed/);
    const id = randomUUID();
    await pool.query("INSERT INTO admin_accounts(id,email,password_hash) VALUES($1,'fixture@example.test','fixture')", [id]);
    await assert.rejects(recoverInitialMigration(pool, directory), /recovery refused/);
    assert.equal((await pool.query("SELECT id FROM admin_accounts")).rows[0].id, id);
    await pool.query("DELETE FROM admin_accounts WHERE id=$1", [id]);
    await pool.query("ALTER TABLE admin_accounts ADD COLUMN unexpected integer");
    await assert.rejects(recoverInitialMigration(pool, directory), /recovery refused/);
    await pool.query("ALTER TABLE admin_accounts DROP COLUMN unexpected");
    await recoverInitialMigration(pool, directory);
    assert.equal((await pool.query("SELECT state FROM app_migrations")).rows[0].state, "applied");
    assert.equal((await runMigrations(pool, directory)).length, (await readMigrations(directory)).length - 1);
    assert.deepEqual(await runMigrations(pool, directory), []);
    await assert.rejects(recoverInitialMigration(pool, directory), /recovery refused/);
  } finally { await closeMysqlPool(); }
});
