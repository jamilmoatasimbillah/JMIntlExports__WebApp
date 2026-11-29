import "server-only";

import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import type { Pool, PoolClient } from "@/shared/database/mysql";

import { databaseEngine, migrationSql } from "@/shared/database/migration-dialect";

type Queryable = Pick<PoolClient, "query">;
export class MigrationError extends Error {}
export type MigrationFile = {
  name: string;
  version: number;
  sql: string;
  checksum: string;
};
type History = { name: string; checksum: string | null; state?: string };
export type MigrationStatus = {
  name: string;
  state: "pending" | "applied" | "unverified" | "changed" | "missing" | "failed";
};

export async function readMigrations(directory: URL): Promise<MigrationFile[]> {
  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const versions = new Set<number>();
  const files: MigrationFile[] = [];

  for (const name of names) {
    const match = /^(\d{4})_[a-z0-9]+(?:[_-][a-z0-9]+)*\.sql$/.exec(name);
    const version = Number(match?.[1]);

    if (!match || version < 1 || versions.has(version))
      throw new MigrationError(
        `Invalid or duplicate migration version: ${name}`,
      );
    versions.add(version);
    const sql = await readFile(new URL(name, directory), "utf8");
    files.push({
      name,
      version,
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    });
  }

  return files;
}

async function history(db: Queryable): Promise<History[]> {
  const exists = await db.query("SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='app_migrations'");
  if (!exists.rowCount) return [];
  return (await db.query<History>("SELECT name,checksum,state FROM app_migrations ORDER BY name")).rows;
}

export function compareMigrations(
  files: MigrationFile[],
  applied: History[],
): MigrationStatus[] {
  const failed = new Set(applied.filter((entry) => entry.state && entry.state !== "applied").map((entry) => entry.name));
  const records = new Map(applied.map((entry) => [entry.name, entry.checksum]));
  const statuses: MigrationStatus[] = files.map((file) => ({
    name: file.name,
    state: failed.has(file.name) ? "failed" : !records.has(file.name)
      ? "pending"
      : records.get(file.name) === null
        ? "unverified"
        : records.get(file.name) === file.checksum
          ? "applied"
          : "changed",
  }));

  for (const entry of applied) {
    if (!files.some((file) => file.name === entry.name))
      statuses.push({ name: entry.name, state: "missing" });
  }

  return statuses.sort((a, b) => a.name.localeCompare(b.name));
}

export async function migrationStatus(db: Queryable, directory: URL) {
  const files = await readMigrations(directory);

  return compareMigrations(files, await history(db));
}

export function validateHistory(
  statuses: MigrationStatus[],
  adoptLegacy = false,
) {
  const invalid = statuses.find(
    (entry) =>
      entry.state === "failed" ||
      entry.state === "changed" ||
      entry.state === "missing" ||
      (!adoptLegacy && entry.state === "unverified"),
  );

  if (invalid?.state === "failed")
    throw new MigrationError(
      `Migration ${invalid.name} previously failed or was interrupted. MySQL/MariaDB DDL may already be committed. Run migration:diagnose and inspect the partial schema before recovery. --adopt-legacy cannot repair a failed migration.`,
    );

  if (invalid)
    throw new MigrationError(
      `Migration ${invalid.name} is ${invalid.state}. Restore the original file; legacy history requires reviewed --adopt-legacy.`,
    );

  let pending = false;

  for (const entry of statuses) {
    if (entry.state === "pending") pending = true;
    else if (pending)
      throw new MigrationError(
        "A pending migration precedes applied history. Create a new migration after the latest version.",
      );
  }
}

export async function runMigrations(
  pool: Pool,
  directory: URL,
  adoptLegacy = false,
): Promise<string[]> {
  const files = await readMigrations(directory);
  const client = await pool.connect();
  try {
    const version = (await client.query<{ version: string }>("SELECT VERSION() AS version")).rows[0].version;
    const engine = databaseEngine(version);
    await client.query("SELECT GET_LOCK(SHA2(CONCAT('jm:migrations:',DATABASE()),256),10) AS locked");
    await client.query("CREATE TABLE IF NOT EXISTS app_migrations (name varchar(255) PRIMARY KEY, applied_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), checksum char(64), state varchar(16) NOT NULL DEFAULT 'applying') ENGINE=InnoDB");
    const statuses = compareMigrations(files, await history(client));
    validateHistory(statuses, adoptLegacy);
    for (const entry of statuses.filter((entry) => entry.state === "unverified")) {
      await client.query("UPDATE app_migrations SET checksum=$1 WHERE name=$2", [files.find((file) => file.name === entry.name)!.checksum, entry.name]);
    }
    const applied: string[] = [];
    for (const entry of statuses.filter((entry) => entry.state === "pending")) {
      const file = files.find((file) => file.name === entry.name)!;
      await client.query("INSERT INTO app_migrations(name,checksum,state) VALUES($1,$2,'applying')", [file.name, file.checksum]);
      let statementNumber = 0;
      try {
        for (const statement of splitMigrationSql(migrationSql(file.sql, engine))) {
          statementNumber++;
          await client.query(statement);
        }
        await client.query("UPDATE app_migrations SET state='applied',applied_at=CURRENT_TIMESTAMP(6) WHERE name=$1", [file.name]);
      } catch (cause) {
        await client.query("UPDATE app_migrations SET state='failed' WHERE name=$1", [file.name]);
        throw new MigrationError(`Migration ${file.name} failed at statement ${statementNumber}${databaseFailureCode(cause)}. MySQL/MariaDB DDL may already be committed. Restore a backup or review and repair the partial schema/history before retrying.`, { cause });
      }
      applied.push(file.name);
    }
    return applied;
  } finally { client.release(); }
}

// Migration files contain plain statements/single-statement SIGNAL triggers.
// Stored programs and client-side DELIMITER commands are intentionally unsupported.
export function splitMigrationSql(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let quote = "";
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (!quote && (sql.slice(i, i + 2) === "--" || c === "#")) {
      while (i < sql.length && sql[i] !== "\n") i++;
      current += "\n";
      continue;
    }
    if (!quote && sql.slice(i, i + 2) === "/*") throw new MigrationError("Block comments are unsupported in migrations.");
    if (quote) {
      current += c;
      if (c === "\\") { current += sql[++i] ?? ""; continue; }
      if (c === quote) {
        if (sql[i + 1] === quote) current += sql[++i];
        else quote = "";
      }
    } else if (["'", '\"', "`"].includes(c)) { quote = c; current += c; }
    else if (c === ";") { if (current.trim()) statements.push(current.trim()); current = ""; }
    else current += c;
  }
  if (quote) throw new MigrationError("Unterminated SQL string.");
  if (current.trim()) statements.push(current.trim());
  if (statements.some((statement) => /^(?:BEGIN|COMMIT|ROLLBACK|DELIMITER)\b/i.test(statement))) throw new MigrationError("Migrations must contain standalone SQL statements.");
  return statements;
}

export async function createMigration(
  directory: URL,
  slug: string,
): Promise<string> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100)
    throw new MigrationError(
      "Use a short lowercase migration name, e.g. add-product-notes.",
    );
  const files = await readMigrations(directory);
  const next = Math.max(0, ...files.map((file) => file.version)) + 1;

  if (next > 9999)
    throw new MigrationError("The four-digit migration sequence is exhausted.");
  const name = `${String(next).padStart(4, "0")}_${slug.replaceAll("-", "_")}.sql`;
  // Reserve the version exclusively even when two commands use different slugs.
  const lock = new URL(".create-lock", directory);
  let locked = false;

  try {
    await writeFile(lock, "", { flag: "wx" });
    locked = true;
    const latest = await readMigrations(directory);

    if (latest.some((file) => file.version >= next))
      throw new MigrationError("Migration sequence changed. Run create again.");
    await writeFile(
      new URL(name, directory),
      `-- ${slug}\n-- Write forward-only MySQL SQL here. DDL commits implicitly; partial failures require review.\n`,
      { flag: "wx" },
    );
  } finally {
    if (locked) {
      const { unlink } = await import("node:fs/promises");
      await unlink(lock);
    }
  }

  return name;
}

export function databaseFailureCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && /^ER_[A-Z0-9_]{1,64}$/.test(code)) return ` (${code})`;
  const errno = (error as { errno?: unknown } | null)?.errno;
  return typeof errno === "number" && Number.isInteger(errno) && errno > 0 && errno < 100000 ? ` (database error ${errno})` : "";
}

export async function diagnoseMigrations(db: Queryable, directory: URL) {
  const server = (await db.query<{ version: string }>("SELECT VERSION() AS version")).rows[0].version;
  const tables = (await db.query<{ name: string; engine: string }>("SELECT table_name AS name,engine FROM information_schema.tables WHERE table_schema=DATABASE() ORDER BY table_name")).rows;
  return { server, engine: databaseEngine(server), statuses: await migrationStatus(db, directory), tables };
}
