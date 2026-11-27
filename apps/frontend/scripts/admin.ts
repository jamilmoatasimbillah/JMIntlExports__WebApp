import { loadEnvFile } from "node:process";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";

import { z } from "zod";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "env-file": { type: "string" },
      "pg-host": { type: "string" },
      email: { type: "string" },
    },
  });

  if (values["env-file"]) loadEnvFile(values["env-file"]);
  if (values["pg-host"]) process.env.PGHOST = values["pg-host"];

  const { getPostgresPool, closePostgresPool } =
    await import("@/shared/database/postgres");
  const { hashPassword } = await import("@/shared/auth/password");
  const pool = getPostgresPool();

  try {
    if (positionals[0] === "migrate") {
      const client = await pool.connect();

      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(505050)");
        await client.query(
          "CREATE TABLE IF NOT EXISTS app_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
        );

        for (const name of (
          await readdir(new URL("../migrations/", import.meta.url))
        )
          .filter((name) => name.endsWith(".sql"))
          .sort()) {
          if (
            (
              await client.query("SELECT 1 FROM app_migrations WHERE name=$1", [
                name,
              ])
            ).rowCount
          )
            continue;
          await client.query(
            await readFile(
              new URL(`../migrations/${name}`, import.meta.url),
              "utf8",
            ),
          );
          await client.query("INSERT INTO app_migrations(name) VALUES($1)", [
            name,
          ]);
        }

        await client.query("COMMIT");
        console.log("Admin migrations applied.");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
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
            "UPDATE admin_accounts SET password_hash=$1 WHERE email=$2 RETURNING id",
            [hash, email],
          );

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
        "DELETE FROM admin_login_attempts WHERE window_start < now()-interval '1 day'",
      );
      console.log("Expired authentication records removed.");
    } else {
      throw new Error(
        "Use migrate, create --email, reset --email, or cleanup.",
      );
    }
  } finally {
    await closePostgresPool();
  }
}

main().catch(() => {
  console.error(
    "Admin command failed. Check command options, password rules, account existence, and database configuration. No credentials were printed.",
  );
  process.exitCode = 1;
});
