import assert from "node:assert/strict";
import { test } from "node:test";
import { bindParameters } from "@/shared/database/mysql";
import { splitMigrationSql } from "@/shared/database/migrations";

test("MySQL bindings preserve repeated positions, quoted literals and binary values without interpolating input", () => {
  const dangerous = "'; DROP TABLE admin_accounts; --";
  const bytes = new Uint8Array([0, 255, 137]);
  const result = bindParameters("SELECT $2,$1,$2,'$1',`$2`,$3", [dangerous, 7, bytes]);
  assert.equal(result.statement, "SELECT ?,?,?,'$1',`$2`,?");
  assert.deepEqual(result.parameters, [7, dangerous, 7, Buffer.from(bytes)]);
  assert.throws(() => bindParameters("SELECT $2", [1]), /Missing/);
});

test("MySQL migration splitter respects quoted delimiters and refuses unsupported transaction/program syntax", () => {
  assert.deepEqual(splitMigrationSql("-- setup\nSELECT 'a;b'; SELECT 'it''s; safe'; # tail\nSELECT 1;"), ["SELECT 'a;b'", "SELECT 'it''s; safe'", "SELECT 1"]);
  assert.throws(() => splitMigrationSql("BEGIN; SELECT 1; COMMIT;"), /standalone/);
  assert.throws(() => splitMigrationSql("SELECT 'unterminated"), /Unterminated/);
  assert.throws(() => splitMigrationSql("/* unsupported */ SELECT 1"), /Block comments/);
});

test("isolated MySQL preserves Unicode limits, exact bigints, UTC/JSON/binary values and no-op receipt counts", { skip: process.env.MYSQL_TEST_DATABASE !== "1" }, async () => {
  assert.equal(process.env.MYSQL_DATABASE, "issu7_mysql_test");
  const { getMysqlPool, closeMysqlPool } = await import("@/shared/database/mysql");
  const { resetTestDatabase } = await import("./mysql-fixture");
  const { randomUUID } = await import("node:crypto");
  const pool = getMysqlPool();
  try {
    await resetTestDatabase(pool);
    const id = randomUUID();
    await pool.query("INSERT INTO catalogue_products(id,name,currency,revision) VALUES($1,$2,'INR',$3)", [id, "क".repeat(200), randomUUID()]);
    await assert.rejects(pool.query("UPDATE catalogue_products SET name=$2 WHERE id=$1", [id, "क".repeat(201)]), (error: unknown) => (error as { code?: string }).code === "ER_CHECK_CONSTRAINT_VIOLATED");
    const row = (await pool.query("SELECT CAST('9007199254740993' AS SIGNED) AS exact_amount, CAST('2026-11-29 12:34:56.123456' AS DATETIME(6)) AS observed, JSON_OBJECT('active',true,'items',JSON_ARRAY(1,2)) AS payload, UNHEX('00ff89') AS bytes")).rows[0];
    assert.equal(row.exact_amount, "9007199254740993");
    assert.equal(row.observed.toISOString(), "2026-11-29T12:34:56.123Z");
    assert.deepEqual(row.payload, { active: true, items: [1, 2] });
    assert.deepEqual(row.bytes, Buffer.from([0, 255, 137]));
    const sql = "INSERT INTO checkout_requests(request_id,input_hash,state) VALUES($1,'test','pending') ON DUPLICATE KEY UPDATE request_id=request_id";
    const request = randomUUID();
    assert.equal((await pool.query(sql, [request])).rowCount, 1);
    assert.equal((await pool.query(sql, [request])).rowCount, 0);
  } finally { await closeMysqlPool(); }
});
