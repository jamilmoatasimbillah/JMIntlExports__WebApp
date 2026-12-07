import "server-only";

import mysql, { type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2";
import { z } from "zod";

const configSchema = z.object({
  MYSQL_HOST: z.string().min(1),
  MYSQL_PORT: z.coerce.number().int().min(1).max(65535),
  MYSQL_DATABASE: z.string().min(1),
  MYSQL_USER: z.string().min(1),
  MYSQL_PASSWORD: z.string().min(1),
  MYSQL_SERVER_PUBLIC_KEY: z.string().optional(),
});

export type QueryResult<T> = { rows: T[]; rowCount: number };

function connectionError(error: Error) {
  if (!(error instanceof AggregateError)) return error;
  // React's development serializer cannot reconstruct Node's AggregateError.
  // Do not pass nested socket errors or connection details across that boundary.
  const safe = new Error("The database connection is temporarily unavailable. Please try again.");
  const code = (error as Error & { code?: unknown }).code;
  if (typeof code === "string" && ["ETIMEDOUT", "ECONNREFUSED", "ENETUNREACH", "EHOSTUNREACH", "ECONNRESET", "ENOTFOUND", "EAI_AGAIN"].includes(code))
    Object.assign(safe, { code });
  return safe;
}

// Preserve reusable numbered bindings, including repeated/out-of-order parameters.
// SQL is application-owned; values are always sent separately to the driver.
export function bindParameters(sql: string, values: readonly unknown[]) {
  const parameters: unknown[] = [];
  const statement = sql.replace(/'(?:''|[^'])*'|`[^`]*`|"[^"]*"|\$(\d+)/g, (token, index) => {
    if (!index) return token;
    const i = Number(index) - 1;
    if (i >= values.length) throw new Error("Missing database parameter.");
    const value = values[i];
    parameters.push(value instanceof Uint8Array ? Buffer.from(value) : value);
    return "?";
  });
  return { statement, parameters };
}

export class PoolClient {
  // Native private fields keep driver internals/credentials out of React's
  // development debug serialization of this async function's return value.
  readonly #connection: PoolConnection;

  constructor(connection: PoolConnection) {
    this.#connection = connection;
  }

  // Existing repositories return typed rows and affected counts through one contract.
  async query<T = RowDataPacket>(sql: string, values: readonly unknown[] = []): Promise<QueryResult<T>> {
    const { statement, parameters } = bindParameters(sql, values);
    const result = await new Promise<RowDataPacket[] | ResultSetHeader>((resolve, reject) => {
      this.#connection.query<RowDataPacket[] | ResultSetHeader>(
        { sql: statement, timeout: 12_000 }, parameters,
        (error, result) => error ? reject(error) : resolve(result),
      );
    });
    const rows = Array.isArray(result) ? result as unknown as T[] : [];
    if (/GET_LOCK\(/i.test(sql) && /,10\)/.test(sql) && !(rows[0] as { locked?: boolean })?.locked)
      throw new Error("Database operation is busy. Retry shortly.");
    return { rows, rowCount: Array.isArray(result) ? rows.length : result.affectedRows };
  }

  release(destroy = false) {
    if (destroy) { this.#connection.destroy(); return; }
    // Named locks survive COMMIT/ROLLBACK. Do not return a locked session to the pool.
    this.#connection.query("SELECT RELEASE_ALL_LOCKS()", (error) => {
      if (error) this.#connection.destroy();
      else this.#connection.release();
    });
  }
}

export class Pool {
  readonly #pool: ReturnType<typeof mysql.createPool>;
  readonly #initialized = new WeakSet<object>();

  constructor(config: z.infer<typeof configSchema>) {
    this.#pool = mysql.createPool({
      host: config.MYSQL_HOST, port: config.MYSQL_PORT, database: config.MYSQL_DATABASE,
      user: config.MYSQL_USER, password: config.MYSQL_PASSWORD,
      // Pin a key obtained through a trusted operator channel; never fetch it unauthenticated.
      serverPublicKey: config.MYSQL_SERVER_PUBLIC_KEY?.trim().replace(/\\n/g, "\n") || undefined,
      connectionLimit: 5, maxIdle: 2, connectTimeout: 5_000, idleTimeout: 10_000,
      timezone: "Z", charset: "utf8mb4_bin", supportBigNumbers: true, bigNumberStrings: true,
      multipleStatements: false, flags: ["-FOUND_ROWS"],
      typeCast(field, next) {
        // MariaDB exposes its validated JSON alias as text rather than MYSQL_TYPE_JSON.
        if (["items", "details"].includes(field.name) && ["BLOB", "VAR_STRING", "STRING"].includes(field.type)) {
          const value = field.string();
          return value === null ? null : JSON.parse(value);
        }
        if (["exists", "locked", "publication_started", "has_image", "image_attached", "has_bytes"].includes(field.name)) { const value = field.string(); return value === null ? null : value === "1"; }
        if (field.type === "TINY" && field.length === 1) { const value = field.string(); return value === null ? null : value === "1"; }
        // COUNT is safe for application-sized tables; bigint columns remain exact strings.
        if (field.type === "LONGLONG" && ["count", "total", "pictures", "attached"].includes(field.name)) return Number(field.string());
        return next();
      },
    });
    this.#pool.on("connection", (connection) => {
      connection.on("error", (error: unknown) => {
        const code = (error as { code?: unknown } | null)?.code;
        const identifier = typeof code === "string" && /^[A-Z][A-Z0-9_]{1,64}$/.test(code) ? ` (${code})` : "";
        console.error(`A MySQL connection failed${identifier}.`);
      });
    });
  }

  connect(): Promise<PoolClient> {
    // Resolve only our opaque client: the driver's promise getConnection exposes
    // enumerable native connection/Query objects to React's dev debug serializer.
    return new Promise((resolve, reject) => {
      this.#pool.getConnection((error, connection) => {
        if (error) { reject(connectionError(error)); return; }
        if (this.#initialized.has(connection)) {
          resolve(new PoolClient(connection));
          return;
        }
        connection.query({ sql: "SET time_zone = '+00:00'", timeout: 5_000 }, (setupError) => {
          if (setupError) {
            connection.destroy();
            reject(connectionError(setupError));
            return;
          }
          this.#initialized.add(connection);
          resolve(new PoolClient(connection));
        });
      });
    });
  }
  async query<T = RowDataPacket>(sql: string, values: readonly unknown[] = []): Promise<QueryResult<T>> {
    const client = await this.connect();
    try { return await client.query<T>(sql, values); } finally { client.release(); }
  }
  end(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.#pool.end((error) => error ? reject(error) : resolve());
    });
  }
}

const databaseGlobal = globalThis as typeof globalThis & { mysqlPool?: Pool };
export function getMysqlPool(): Pool {
  if (databaseGlobal.mysqlPool) return databaseGlobal.mysqlPool;
  const result = configSchema.safeParse(process.env);
  if (!result.success) throw new Error("MySQL requires valid MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER and MYSQL_PASSWORD settings.");
  return databaseGlobal.mysqlPool = new Pool(result.data);
}
export async function verifyMysqlConnection() {
  try { await getMysqlPool().query("SELECT 1 AS connected"); }
  catch { throw new Error("MySQL connection failed. Check the server and MYSQL connection settings."); }
}
export async function closeMysqlPool() {
  const pool = databaseGlobal.mysqlPool;
  delete databaseGlobal.mysqlPool;
  await pool?.end();
}
