import "server-only";

import { Pool } from "pg";
import { z } from "zod";

const databaseConfigSchema = z.object({
  PGHOST: z.string().min(1),
  PGPORT: z.coerce.number().int().min(1).max(65535),
  PGDATABASE: z.string().min(1),
  PGUSER: z.string().min(1),
  PGPASSWORD: z.string().min(1),
});

const databaseGlobal = globalThis as typeof globalThis & { postgresPool?: Pool };

export function getPostgresPool(): Pool {
  if (databaseGlobal.postgresPool) {
    return databaseGlobal.postgresPool;
  }

  const result = databaseConfigSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error("PostgreSQL requires valid PGHOST, PGPORT, PGDATABASE, PGUSER, and PGPASSWORD settings.");
  }

  const config = result.data;
  const pool = new Pool({
    host: config.PGHOST,
    port: config.PGPORT,
    database: config.PGDATABASE,
    user: config.PGUSER,
    password: config.PGPASSWORD,
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 10_000,
    query_timeout: 12_000,
    application_name: "jmintl-frontend",
  });

  pool.on("error", () => {
    console.error("An idle PostgreSQL connection failed.");
  });

  databaseGlobal.postgresPool = pool;

  return pool;
}

export async function verifyPostgresConnection(): Promise<void> {
  try {
    await getPostgresPool().query("SELECT 1 AS connected");
  } catch {
    throw new Error("PostgreSQL connection failed. Check the server and PG connection settings.");
  }
}

export async function closePostgresPool(): Promise<void> {
  const pool = databaseGlobal.postgresPool;
  delete databaseGlobal.postgresPool;

  await pool?.end();
}
