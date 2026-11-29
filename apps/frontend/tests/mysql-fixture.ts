import { getMysqlPool, type Pool } from "@/shared/database/mysql";
import { runMigrations } from "@/shared/database/migrations";

export async function resetTestDatabase(pool: Pool = getMysqlPool(), migrate = true) {
  if (!/^issu\d+_[a-z_]*test$/.test(process.env.MYSQL_DATABASE ?? "")) throw new Error("Disposable database required.");
  const client = await pool.connect();
  try {
    await client.query("SET FOREIGN_KEY_CHECKS=0");
    for (const { name } of (await client.query<{ name: string }>("SELECT table_name AS name FROM information_schema.tables WHERE table_schema=DATABASE()")).rows) {
      if (!/^[a-z_]+$/.test(name)) throw new Error("Unexpected table.");
      await client.query(`DROP TABLE \`${name}\``);
    }
  } finally { await client.query("SET FOREIGN_KEY_CHECKS=1"); client.release(); }
  if (migrate) await runMigrations(pool, new URL("../migrations/", import.meta.url));
}
