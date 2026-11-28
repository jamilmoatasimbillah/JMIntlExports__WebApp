import "server-only";

import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import type { Pool, PoolClient } from "pg";

type Queryable = Pick<PoolClient, "query">;
export class MigrationError extends Error {}
export type MigrationFile = {
  name: string;
  version: number;
  sql: string;
  checksum: string;
};
type History = { name: string; checksum: string | null };
export type MigrationStatus = {
  name: string;
  state: "pending" | "applied" | "unverified" | "changed" | "missing";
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
  const exists = await db.query<{ exists: string | null }>(
    "SELECT to_regclass('public.app_migrations') AS exists",
  );

  if (!exists.rows[0].exists) return [];

  const columns = await db.query(
    "SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='app_migrations' AND column_name='checksum'",
  );
  const records = await db.query<History>(
    `SELECT name, ${columns.rowCount ? "checksum" : "NULL::text AS checksum"} FROM public.app_migrations ORDER BY name`,
  );

  return records.rows;
}

export function compareMigrations(
  files: MigrationFile[],
  applied: History[],
): MigrationStatus[] {
  const records = new Map(applied.map((entry) => [entry.name, entry.checksum]));
  const statuses: MigrationStatus[] = files.map((file) => ({
    name: file.name,
    state: !records.has(file.name)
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
      entry.state === "changed" ||
      entry.state === "missing" ||
      (!adoptLegacy && entry.state === "unverified"),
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
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(505050)");
    const statuses = compareMigrations(files, await history(client));
    validateHistory(statuses, adoptLegacy);
    await client.query(
      "CREATE TABLE IF NOT EXISTS public.app_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now(), checksum text)",
    );
    await client.query(
      "ALTER TABLE public.app_migrations ADD COLUMN IF NOT EXISTS checksum text",
    );

    for (const entry of statuses.filter(
      (entry) => entry.state === "unverified",
    )) {
      await client.query(
        "UPDATE public.app_migrations SET checksum=$1 WHERE name=$2",
        [files.find((file) => file.name === entry.name)!.checksum, entry.name],
      );
    }

    const applied: string[] = [];

    for (const entry of statuses.filter((entry) => entry.state === "pending")) {
      const file = files.find((file) => file.name === entry.name)!;

      try {
        await client.query(file.sql);
      } catch {
        throw new MigrationError(
          `Migration ${file.name} failed. All changes in this run were rolled back. Inspect its SQL and database permissions.`,
        );
      }

      await client.query(
        "INSERT INTO public.app_migrations(name,checksum) VALUES($1,$2)",
        [file.name, file.checksum],
      );
      applied.push(file.name);
    }

    await client.query("COMMIT");

    return applied;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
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
      `-- ${slug}\n-- Write forward-only PostgreSQL SQL here. The manager owns the transaction.\n`,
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
