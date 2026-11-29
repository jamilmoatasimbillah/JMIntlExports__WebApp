import { loadEnvFile } from "node:process";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";

import { z } from "zod";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "env-file": { type: "string" },
      "mysql-host": { type: "string" },
      email: { type: "string" },
    },
  });

  if (values["env-file"]) loadEnvFile(values["env-file"]);
  if (values["mysql-host"]) process.env.MYSQL_HOST = values["mysql-host"];

  const { getMysqlPool, closeMysqlPool } =
    await import("@/shared/database/mysql");
  const { hashPassword } = await import("@/shared/auth/password");
  const pool = getMysqlPool();

  try {
    if (positionals[0] === "migrate") {
      const { runMigrations } = await import("@/shared/database/migrations");
      await runMigrations(pool, new URL("../migrations/", import.meta.url));
      console.log(
        "Admin migrations applied. Use migration:status for history.",
      );
    } else if (["create", "reset"].includes(positionals[0])) {
      const email = z.email().parse(values.email?.trim().toLowerCase());

      if (!process.stdin.isTTY)
        throw new Error("Use an interactive terminal for password entry.");

      const silent = new Writable({
        write(_chunk, _encoding, callback) {
          callback();
        },
      });
      const terminal = createInterface({
        input: process.stdin,
        output: silent,
        terminal: true,
      });
      let password: string;

      try {
        process.stderr.write("New password (12–256 characters, hidden): ");
        password = await terminal.question("");
        process.stderr.write("\nRepeat password (hidden): ");
        const repeat = await terminal.question("");
        process.stderr.write("\n");

        if (
          password !== repeat ||
          password.length < 12 ||
          password.length > 256
        )
          throw new Error(
            "Passwords must match and contain 12–256 characters.",
          );
      } finally {
        terminal.close();
      }

      const hash = await hashPassword(password);
      const client = await pool.connect();

      try {
        await client.query("BEGIN");

        if (positionals[0] === "create") {
          await client.query(
            "INSERT INTO admin_accounts(id,email,password_hash) VALUES($1,$2,$3)",
            [randomUUID(), email, hash],
          );
        } else {
          const updated = await client.query<{ id: string }>(
            "SELECT id FROM admin_accounts WHERE email=$1 FOR UPDATE", [email],
          );
          await client.query("UPDATE admin_accounts SET password_hash=$1 WHERE email=$2", [hash, email]);

          if (!updated.rows.length) throw new Error("Account not found.");
          await client.query("DELETE FROM admin_sessions WHERE account_id=$1", [
            updated.rows[0].id,
          ]);
        }

        await client.query("COMMIT");
        console.log("Admin credentials saved.");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    } else if (positionals[0] === "cleanup") {
      await pool.query("DELETE FROM admin_sessions WHERE expires_at <= now()");
      await pool.query(
        "DELETE FROM admin_login_attempts WHERE window_start < now()-INTERVAL 1 DAY",
      );
      console.log("Expired authentication records removed.");
    } else {
      throw new Error(
        "Use migrate, create --email, reset --email, or cleanup.",
      );
    }
  } finally {
    await closeMysqlPool();
  }
}

main().catch(() => {
  console.error(
    "Admin command failed. Check command options, password rules, account existence, and database configuration. No credentials were printed.",
  );
  process.exitCode = 1;
});
