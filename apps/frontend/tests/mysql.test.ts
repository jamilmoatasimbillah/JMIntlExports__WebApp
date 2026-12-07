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
    await assert.rejects(pool.query("UPDATE catalogue_products SET name=$2 WHERE id=$1", [id, "क".repeat(201)]), (error: unknown) => {
      const failure = error as { code?: string; errno?: number; sqlState?: string; message?: string };
      // mysql2's symbolic codes use MySQL's table; MariaDB's 4025 has a different meaning.
      return failure.code === "ER_CHECK_CONSTRAINT_VIOLATED"
        || (failure.errno === 4025 && failure.sqlState === "23000" && failure.message?.includes("catalogue_product_name_length") === true);
    });
    const row = (await pool.query("SELECT CAST('9007199254740993' AS SIGNED) AS exact_amount, CAST('2026-11-29 12:34:56.123456' AS DATETIME(6)) AS observed, JSON_OBJECT('active',true,'items',JSON_ARRAY(1,2)) AS items, UNHEX('00ff89') AS bytes")).rows[0];
    assert.equal(row.exact_amount, "9007199254740993");
    assert.equal(row.observed.toISOString(), "2026-11-29T12:34:56.123Z");
    assert.deepEqual(row.items, { active: true, items: [1, 2] });
    assert.deepEqual(row.bytes, Buffer.from([0, 255, 137]));
    const sql = "INSERT INTO checkout_requests(request_id,input_hash,state) VALUES($1,'test','pending') ON DUPLICATE KEY UPDATE request_id=request_id";
    const request = randomUUID();
    assert.equal((await pool.query(sql, [request])).rowCount, 1);
    assert.equal((await pool.query(sql, [request])).rowCount, 0);
  } finally { await closeMysqlPool(); }
});

test("database clients hide driver state from development serialization and clean locks before release", async () => {
  const { PoolClient } = await import("@/shared/database/mysql");
  let released = false;
  let destroyed = false;
  let failCleanup = false;
  const statements: string[] = [];
  const driver = {
    config: { password: "must-not-be-serialized" },
    query: (sql: string | { sql: string }, parameters: unknown, callback?: (error: Error | null, rows?: unknown, fields?: unknown[]) => void) => {
      const statement = typeof sql === "string" ? sql : sql.sql;
      statements.push(statement);
      const done = typeof parameters === "function" ? parameters : callback!;
      setImmediate(() => {
        if (failCleanup && statement.includes("RELEASE_ALL_LOCKS")) done(new Error("cleanup failure"));
        else done(null, [{ connected: 1 }], []);
      });
    },
    release: () => { released = true; },
    destroy: () => { destroyed = true; },
  };
  const client = new PoolClient(driver as unknown as import("mysql2").PoolConnection);
  assert.deepEqual(Reflect.ownKeys(client), []);
  assert.equal(JSON.stringify(client), "{}");
  assert.equal((await client.query("SELECT 1 AS connected")).rows[0].connected, 1);
  client.release();
  assert.equal(released, false);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(statements.at(-1), "SELECT RELEASE_ALL_LOCKS()");
  assert.equal(released, true);
  released = false;
  failCleanup = true;
  client.release();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(destroyed, true);
  assert.equal(released, false);
});

test("pool awaits UTC initialization once per native connection and destroys a failed initialization", async (t) => {
  const mysql = (await import("mysql2")).default;
  const { Pool } = await import("@/shared/database/mysql");
  const core = {};
  let setupCalls = 0;
  let destroyed = false;
  let failSetup = false;
  const driver = {
    core,
    query: (_sql: unknown, callback: (error: Error | null) => void) => {
      setupCalls++;
      setImmediate(() => callback(failSetup ? new Error("setup failed") : null));
    },
    release: () => undefined,
    destroy: () => { destroyed = true; },
  };
  t.mock.method(mysql, "createPool", () => ({
    on: () => undefined,
    getConnection: (callback: (error: null, connection: unknown) => void) => callback(null, driver),
    end: (callback: (error: null) => void) => callback(null),
  }) as unknown as ReturnType<typeof mysql.createPool>);
  const config = { MYSQL_HOST: "fixture", MYSQL_PORT: 3306, MYSQL_DATABASE: "fixture", MYSQL_USER: "fixture", MYSQL_PASSWORD: "fixture" };
  const pool = new Pool(config);
  assert.deepEqual(Reflect.ownKeys(pool), []);
  await pool.connect();
  await pool.connect();
  assert.equal(setupCalls, 1);
  const failing = new Pool(config);
  failSetup = true;
  await assert.rejects(failing.connect(), /setup failed/);
  assert.equal(destroyed, true);
});

test("aggregate connection failures become plain errors without nested socket or credential details", async (t) => {
  const mysql = (await import("mysql2")).default;
  const { Pool } = await import("@/shared/database/mysql");
  const aggregate = Object.assign(new AggregateError([new Error("private socket address")], "private connection settings"), {
    code: "ETIMEDOUT",
    connectionConfig: { password: "fixture-secret" },
  });
  t.mock.method(mysql, "createPool", () => ({
    on: () => undefined,
    getConnection: (callback: (error: Error) => void) => callback(aggregate),
  }) as unknown as ReturnType<typeof mysql.createPool>);
  const pool = new Pool({ MYSQL_HOST: "fixture", MYSQL_PORT: 3306, MYSQL_DATABASE: "fixture", MYSQL_USER: "fixture", MYSQL_PASSWORD: "fixture" });
  await assert.rejects(pool.connect(), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.equal(error instanceof AggregateError, false);
    assert.match(error.message, /temporarily unavailable/);
    assert.deepEqual(Object.keys(error), ["code"]);
    assert.equal((error as Error & { code: string }).code, "ETIMEDOUT");
    assert.doesNotMatch(JSON.stringify(error), /private|fixture-secret/);
    assert.equal("cause" in error, false);
    assert.equal("errors" in error, false);
    return true;
  });
});

test("database authentication pins only the configured server key and never enables untrusted retrieval", async (t) => {
  const mysql = (await import("mysql2")).default;
  const { Pool } = await import("@/shared/database/mysql");
  const options: import("mysql2").PoolOptions[] = [];

  t.mock.method(mysql, "createPool", (config: import("mysql2").PoolOptions) => {
    options.push(config);
    return { on: () => undefined } as unknown as ReturnType<typeof mysql.createPool>;
  });

  const config = { MYSQL_HOST: "fixture", MYSQL_PORT: 3306, MYSQL_DATABASE: "fixture", MYSQL_USER: "fixture", MYSQL_PASSWORD: "fixture" };
  new Pool(config);
  new Pool({ ...config, MYSQL_SERVER_PUBLIC_KEY: "  PUBLIC\\nKEY  " });
  new Pool({ ...config, MYSQL_SERVER_PUBLIC_KEY: "  " });

  assert.deepEqual(options.map((option) => option.serverPublicKey), [undefined, "PUBLIC\nKEY", undefined]);
  assert.ok(options.every((option) => option.allowPublicKeyRetrieval !== true));
});
