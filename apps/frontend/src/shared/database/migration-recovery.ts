import "server-only";

import type { Pool } from "@/shared/database/mysql";
import { databaseEngine, migrationSql } from "@/shared/database/migration-dialect";
import { MigrationError, readMigrations, splitMigrationSql, databaseFailureCode } from "@/shared/database/migrations";

const initial = "0001_admin_catalogue.sql";

// This recovers only the observed MariaDB failure immediately before creating
// product_categories. Every other failed/partial state still requires manual review.
export async function recoverInitialMigration(pool: Pool, directory: URL): Promise<void> {
  const file = (await readMigrations(directory)).find((entry) => entry.name === initial);
  if (!file) throw new MigrationError("Initial migration file is missing.");
  const client = await pool.connect();
  const refuse = () => { throw new MigrationError("Initial recovery refused: schema, history or data differs from the verified empty MariaDB prefix. No recovery changes were made. Inspect with migration:diagnose and arrange reviewed recovery."); };

  try {
    const version = (await client.query<{ version: string }>("SELECT VERSION() AS version")).rows[0].version;
    if (databaseEngine(version) !== "mariadb") refuse();
    await client.query("SELECT GET_LOCK(SHA2(CONCAT('jm:migrations:',DATABASE()),256),10) AS locked");
    const tables = (await client.query<{ name: string; engine: string }>("SELECT table_name AS name,engine FROM information_schema.tables WHERE table_schema=DATABASE() ORDER BY table_name")).rows;
    if (JSON.stringify(tables.map((row) => row.name)) !== JSON.stringify(["admin_accounts", "admin_login_attempts", "admin_sessions", "app_migrations"]) || tables.some((row) => row.engine !== "InnoDB")) refuse();
    const history = (await client.query<{ name: string; checksum: string; state: string }>("SELECT name,checksum,state FROM app_migrations")).rows;
    if (history.length !== 1 || history[0].name !== initial || history[0].checksum !== file.checksum || history[0].state !== "failed") refuse();

    const expected: Record<string, string[]> = {
      admin_accounts: ["id:char:36", "email:varchar:255", "password_hash:text:65535", "created_at:datetime:null"],
      admin_login_attempts: ["key_hash:varchar:255", "attempts:int:null", "window_start:datetime:null"],
      admin_sessions: ["token_hash:varchar:255", "account_id:char:36", "expires_at:datetime:null"],
    };
    for (const [table, definition] of Object.entries(expected)) {
      const columns = (await client.query<{ name: string; type: string; length: number | null; nullable: string; precision: number | null; collation: string | null; default_value: string | null }>(
        "SELECT column_name AS name,data_type AS type,character_maximum_length AS length,is_nullable AS nullable,datetime_precision AS `precision`,collation_name AS collation,column_default AS default_value FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=$1 ORDER BY ordinal_position", [table],
      )).rows;
      if (JSON.stringify(columns.map((row) => `${row.name}:${row.type}:${row.length}`)) !== JSON.stringify(definition)) refuse();
      if (columns.some((row) => row.nullable !== "NO" || (row.type === "datetime" && Number(row.precision) !== 6) || (row.collation !== null && !["utf8mb4_bin", "utf8mb4_0900_bin"].includes(row.collation)))) refuse();
      for (const row of columns) {
        const expectedDefault = ["created_at", "window_start"].includes(row.name) ? "current_timestamp(6)" : row.name === "attempts" ? "1" : null;
        if ((row.default_value?.toLowerCase() ?? null) !== expectedDefault) refuse();
      }
      if (Number((await client.query(`SELECT count(*) AS count FROM ${table}`)).rows[0].count) !== 0) refuse();
    }

    const indexes = (await client.query<{ table_name: string; index_name: string; column_name: string; non_unique: number; sub_part: number | null }>("SELECT table_name,index_name,column_name,non_unique,sub_part FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name <> 'app_migrations' ORDER BY table_name,index_name,seq_in_index")).rows;
    const actualIndexes = indexes.map((row) => `${row.table_name}:${row.index_name}:${row.column_name}:${row.non_unique}`).sort();
    const expectedIndexes = [
      "admin_accounts:PRIMARY:id:0", "admin_accounts:email:email:0",
      "admin_login_attempts:PRIMARY:key_hash:0", "admin_sessions:PRIMARY:token_hash:0",
      "admin_sessions:account_id:account_id:1", "admin_sessions:admin_sessions_expiry:expires_at:1",
    ].sort();
    if (JSON.stringify(actualIndexes) !== JSON.stringify(expectedIndexes) || indexes.some((row) => row.sub_part !== null)) refuse();
    const foreignKeys = (await client.query("SELECT table_name,column_name,referenced_table_name,referenced_column_name FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND referenced_table_name IS NOT NULL")).rows;
    if (foreignKeys.length !== 1 || foreignKeys[0].table_name !== "admin_sessions" || foreignKeys[0].column_name !== "account_id" || foreignKeys[0].referenced_table_name !== "admin_accounts" || foreignKeys[0].referenced_column_name !== "id") refuse();
    const rules = (await client.query("SELECT delete_rule,update_rule FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE()")).rows;
    if (rules.length !== 1 || rules[0].delete_rule !== "CASCADE" || rules[0].update_rule !== "RESTRICT") refuse();
    const checks = (await client.query("SELECT table_name,check_clause FROM information_schema.check_constraints WHERE constraint_schema=DATABASE() AND table_name <> 'app_migrations'")).rows;
    if (checks.length !== 1 || checks[0].table_name !== "admin_accounts" || String(checks[0].check_clause).toLowerCase().replaceAll("lcase", "lower").replace(/[\s`()]/g, "") !== "email=lowertrimemail") refuse();
    if ((await client.query("SELECT 1 FROM information_schema.triggers WHERE trigger_schema=DATABASE()")).rowCount) refuse();

    // The first four statements are fully verified above. Do not replay their
    // already-created index or alter/clear the existing account/session tables.
    const statements = splitMigrationSql(migrationSql(file.sql, "mariadb"));
    for (const [index, statement] of statements.slice(4).entries()) {
      try { await client.query(statement); }
      catch (error) {
        throw new MigrationError(`Initial recovery failed at statement ${index + 5}${databaseFailureCode(error)}. Partial DDL may be committed; do not repeat recovery without inspection.`);
      }
    }
    await client.query("UPDATE app_migrations SET state='applied',applied_at=CURRENT_TIMESTAMP(6) WHERE name=$1", [initial]);
  } finally { client.release(); }
}
