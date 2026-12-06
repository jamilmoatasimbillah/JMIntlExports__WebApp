import { parseEnv } from 'node:util';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import mysql from 'mysql2/promise';

export const transferTables = [
  'admin_accounts', 'admin_sessions', 'admin_login_attempts', 'product_categories',
  'product_category_links', 'admin_product_creations', 'product_drafts', 'draft_product_images',
  'variant_stock_snapshots', 'public_request_limits', 'checkout_requests', 'catalogue_products',
  'catalogue_variants', 'catalogue_product_categories', 'catalogue_images', 'inventory_movements',
  'catalogue_provisioning', 'catalogue_order_lines', 'catalogue_sync_reviews', 'catalogue_image_copies',
  'order_snapshots', 'order_events', 'order_refund_cases', 'order_refund_requests',
];
const quote = (name) => {
  if (!/^[a-z_]+$/.test(name)) throw new Error('Unexpected schema identifier.');
  return `\`${name}\``;
};
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, stable(item)]));
  return value;
}
function digest(rows, columns) {
  const normalized = rows.map((row) => columns.map((column) => {
    const value = row[column.name];
    if (value === null) return null;
    if (column.type === 'json') return JSON.stringify(stable(typeof value === 'string' ? JSON.parse(value) : value));
    if (Buffer.isBuffer(value)) return value.toString('hex');
    if (column.type === 'tinyint') return value ? '1' : '0';
    return String(value);
  }));
  return createHash('sha256').update(JSON.stringify(normalized.map((row) => JSON.stringify(row)).sort())).digest('hex');
}

// Both clients are dedicated connections. The caller stops application writers first.
export async function transferPostgres(source, target, expectedDatabase) {
  const database = (await target.query('SELECT DATABASE() AS name'))[0][0].name;
  if (database !== expectedDatabase) throw new Error('Target database confirmation does not match.');
  const [history] = await target.query("SELECT name,checksum,state FROM app_migrations ORDER BY name");
  const directory = new URL('../migrations/', import.meta.url);
  const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
  if (history.length !== files.length) throw new Error('Apply and check all MySQL migrations first.');
  for (const [index, name] of files.entries()) {
    const checksum = createHash('sha256').update(await readFile(new URL(name, directory))).digest('hex');
    if (history[index].name !== name || history[index].state !== 'applied' || history[index].checksum !== checksum) throw new Error('Target migration history is invalid.');
  }
  const sourceHistory = (await source.query('SELECT name FROM app_migrations ORDER BY name')).rows;
  if (sourceHistory.length !== 11 || !sourceHistory.at(-1).name.startsWith('0011_')) throw new Error('Source must have the complete legacy schema through 0011.');
  const [[lock]] = await target.query("SELECT GET_LOCK(SHA2(CONCAT('jm:migrations:',DATABASE()),256),10) AS locked");
  if (!lock.locked) throw new Error('Database migration is busy.');
  try {
    await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    // Preserve legacy source bytes. Noncanonical test markers require an
    // explicit mapping review instead of silently importing them as production.
    for (const table of ['catalogue_products', 'product_drafts', 'product_categories']) {
      const marked = await source.query(`SELECT 1 FROM "${table}" WHERE lower(left(trim(name),6))='[test]' AND name NOT LIKE '[TEST] %' LIMIT 1`);
      if (marked.rowCount) throw new Error('Review noncanonical legacy test markers before transfer.');
    }
    const mismatched = await source.query(`SELECT 1 FROM catalogue_variants v JOIN catalogue_products p ON p.id=v.product_id WHERE (upper(left(v.sku,5))='TEST-') <> (p.name LIKE '[TEST] %') LIMIT 1`);
    if (mismatched.rowCount) throw new Error('Review legacy test product/SKU ownership before transfer.');
    await target.beginTransaction();
    for (const table of transferTables) {
      const [[count]] = await target.query(`SELECT count(*) AS count FROM ${quote(table)}`);
      if (Number(count.count) !== 0) throw new Error('Target application tables must be empty.');
    }
    const report = [];
    for (const table of transferTables) {
      // AUTO_INCREMENT columns are included to preserve immutable posting/event sequence.
      const [allColumns] = await target.query("SELECT column_name AS name,data_type AS type FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND extra NOT LIKE '%VIRTUAL GENERATED%' AND extra NOT LIKE '%STORED GENERATED%' ORDER BY ordinal_position", [table]);
      const testOwner = table === 'catalogue_variants'
        ? `(SELECT p.name LIKE '[TEST] %' FROM catalogue_products p WHERE p.id=source_row.product_id)`
        : ['catalogue_products', 'product_drafts', 'product_categories'].includes(table) ? `source_row.name LIKE '[TEST] %'` : 'false';
      const pgColumns = allColumns.map((column) => {
        if (column.name === 'is_test') return `${testOwner} AS is_test`;
        if (column.name === 'app_environment') return `CASE WHEN EXISTS(SELECT 1 FROM catalogue_order_lines l JOIN catalogue_variants v ON v.id=l.variant_id JOIN catalogue_products p ON p.id=v.product_id WHERE l.store_id=source_row.store_id AND l.order_id=source_row.order_id AND p.name LIKE '[TEST] %') THEN 'mixed' ELSE 'production' END AS app_environment`;
        return column.type === 'datetime' ? `to_char("${column.name}" AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US') AS "${column.name}"` : `"${column.name}"`;
      }).join(',');
      const rows = (await source.query(`SELECT ${pgColumns} FROM "${table}" AS source_row`)).rows;
      const names = allColumns.map((column) => quote(column.name)).join(',');
      for (const row of rows) {
        const values = allColumns.map((column) => column.type === 'json' && row[column.name] !== null ? JSON.stringify(row[column.name]) : row[column.name]);
        await target.query(`INSERT INTO ${quote(table)} (${names}) VALUES (${allColumns.map(() => '?').join(',')})`, values);
      }
      const projection = allColumns.map((column) => column.type === 'datetime' ? `DATE_FORMAT(${quote(column.name)},'%Y-%m-%d %H:%i:%s.%f') AS ${quote(column.name)}` : quote(column.name)).join(',');
      const [copied] = await target.query(`SELECT ${projection} FROM ${quote(table)}`);
      if (rows.length !== copied.length || digest(rows, allColumns) !== digest(copied, allColumns)) throw new Error(`Verification failed for ${table}.`);
      report.push({ table, rows: rows.length });
    }
    await target.commit();
    return report;
  } catch (error) {
    await target.rollback();
    throw error;
  } finally {
    await source.query('ROLLBACK');
    await target.query('SELECT RELEASE_ALL_LOCKS()');
  }
}

async function main() {
  const { parseArgs } = await import('node:util');
  const { values } = parseArgs({ options: { 'source-env': { type: 'string' }, 'target-env': { type: 'string' }, 'confirm-empty-target': { type: 'string' } } });
  if (!values['source-env'] || !values['target-env'] || !values['confirm-empty-target']) throw new Error('Supply source-env, target-env and confirm-empty-target.');
  const sourceEnv = parseEnv(await readFile(values['source-env'], 'utf8'));
  const targetEnv = parseEnv(await readFile(values['target-env'], 'utf8'));
  for (const [env, keys] of [[sourceEnv, ['PGHOST','PGPORT','PGDATABASE','PGUSER','PGPASSWORD']], [targetEnv, ['MYSQL_HOST','MYSQL_PORT','MYSQL_DATABASE','MYSQL_USER','MYSQL_PASSWORD']]]) {
    if (keys.some((key) => !env[key]?.trim())) throw new Error('Complete source and target settings are required.');
  }
  const source = new pg.Client({ host: sourceEnv.PGHOST, port: Number(sourceEnv.PGPORT), database: sourceEnv.PGDATABASE, user: sourceEnv.PGUSER, password: sourceEnv.PGPASSWORD, connectionTimeoutMillis: 5000 });
  const target = await mysql.createConnection({ host: targetEnv.MYSQL_HOST, port: Number(targetEnv.MYSQL_PORT), database: targetEnv.MYSQL_DATABASE, user: targetEnv.MYSQL_USER, password: targetEnv.MYSQL_PASSWORD, timezone: 'Z', supportBigNumbers: true, bigNumberStrings: true, charset: 'utf8mb4_bin' });
  try {
    await source.connect();
    await target.query("SET time_zone = '+00:00'");
    for (const result of await transferPostgres(source, target, values['confirm-empty-target'])) console.log(`${result.table}: ${result.rows} rows verified.`);
  } finally { await source.end(); await target.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(() => {
  console.error('Transfer failed. Source was not modified; target inserts were rolled back. Check schema readiness, empty target, configuration and source/target compatibility. No credentials were printed.');
  process.exitCode = 1;
});
