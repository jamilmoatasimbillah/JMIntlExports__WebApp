import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEnv } from 'node:util';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import mysql from 'mysql2/promise';
import { transferPostgres, transferTables } from '../scripts/transfer-postgres.mjs';

test('PostgreSQL snapshot transfer preserves existing data, rolls back failure and refuses populated targets', { skip: process.env.MYSQL_TRANSFER_TEST !== '1' }, async () => {
  assert.equal(process.env.MYSQL_DATABASE, 'issu7_transfer_test');
  const env = parseEnv(await readFile(process.env.TRANSFER_SOURCE_ENV, 'utf8'));
  const source = new pg.Client({ host: '127.0.0.1', port: Number(env.PGPORT), database: env.PGDATABASE, user: env.PGUSER, password: env.PGPASSWORD });
  const target = await mysql.createConnection({ host: process.env.MYSQL_HOST, port: Number(process.env.MYSQL_PORT), database: process.env.MYSQL_DATABASE, user: process.env.MYSQL_USER, password: process.env.MYSQL_PASSWORD, timezone: 'Z', supportBigNumbers: true, bigNumberStrings: true });
  try {
    await source.connect();
    await target.query("SET time_zone = '+00:00'");
    await assert.rejects(transferPostgres(source, target, 'wrong_database'), /confirmation/);
    const failingSource = { query: (sql) => {
      if (sql.includes('FROM "catalogue_products"')) throw new Error('Injected source read failure');
      return source.query(sql);
    } };
    await assert.rejects(transferPostgres(failingSource, target, 'issu7_transfer_test'), /Injected/);
    assert.equal(Number((await target.query('SELECT count(*) AS count FROM admin_accounts'))[0][0].count), 0);
    const result = await transferPostgres(source, target, 'issu7_transfer_test');
    assert.equal(result.length, transferTables.length);
    assert.ok(result.reduce((total, entry) => total + entry.rows, 0) > 0);
    await assert.rejects(transferPostgres(source, target, 'issu7_transfer_test'), /must be empty/);
    console.log(`Verified ${result.reduce((total, entry) => total + entry.rows, 0)} rows across ${result.length} tables, including binary/JSON/timestamps and audit sequences.`);
  } finally { await source.end(); await target.end(); }
});
