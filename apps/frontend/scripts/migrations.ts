import { recoverInitialMigration } from "@/shared/database/migration-recovery";

import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";

import {
  createMigration,
  migrationStatus,
  runMigrations,
  validateHistory,
  MigrationError,
  diagnoseMigrations,
} from "@/shared/database/migrations";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "env-file": { type: "string" },
      "mysql-host": { type: "string" },
      "recover-initial": { type: "boolean", default: false },
      "adopt-legacy": { type: "boolean", default: false },
    },
  });
  const directory = new URL("../migrations/", import.meta.url);
  const command = positionals[0];

  if (command === "create") {
    console.log(
      `Created ${await createMigration(directory, positionals[1] ?? "")}. Edit the SQL before running it.`,
    );
    return;
  }

  if (!["status", "check", "run", "diagnose"].includes(command))
    throw new MigrationError(
      "Use migration:create -- name, migration:status, migration:check, migration:diagnose, or migration:run.",
    );
  if (values["recover-initial"] && (command !== "run" || values["adopt-legacy"]))
    throw new MigrationError("--recover-initial requires run and cannot combine with --adopt-legacy.");
  if (values["adopt-legacy"] && command !== "run")
    throw new MigrationError("--adopt-legacy is supported only with run.");
  if (values["env-file"]) loadEnvFile(values["env-file"]);
  if (values["mysql-host"]) process.env.MYSQL_HOST = values["mysql-host"];
  const { getMysqlPool, closeMysqlPool } =
    await import("@/shared/database/mysql");

  try {
    const pool = getMysqlPool();

    if (command === "diagnose") {
      const diagnostic = await diagnoseMigrations(pool, directory);
      console.log(`Server: ${diagnostic.server}`);
      console.log(`Migration dialect: ${diagnostic.engine}`);
      for (const entry of diagnostic.statuses) console.log(`${entry.state.padEnd(12)} ${entry.name}`);
      console.log(`Existing tables: ${diagnostic.tables.map((table) => `${table.name} (${table.engine})`).join(", ") || "none"}`);
      return;
    }
    if (command === "run") {
      if (values["recover-initial"]) {
        await recoverInitialMigration(pool, directory);
        console.log("Verified empty MariaDB initial migration recovered; existing tables retained.");
      }
      const applied = await runMigrations(
        pool,
        directory,
        values["adopt-legacy"],
      );
      console.log(
        applied.length
          ? `Applied: ${applied.join(", ")}`
          : "Database is up to date.",
      );
    } else {
      const statuses = await migrationStatus(pool, directory);
      for (const entry of statuses)
        console.log(`${entry.state.padEnd(12)} ${entry.name}`);
      if (!statuses.length) console.log("No migration files or history.");
      validateHistory(statuses);
      if (
        command === "check" &&
        statuses.some((entry) => entry.state === "pending")
      )
        throw new MigrationError(
          "Pending migrations exist. Run migration:run before serving the new application version.",
        );
    }
  } finally {
    await closeMysqlPool();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof MigrationError
      ? error.message
      : "Migration command failed. Check database configuration, connectivity, permissions, and the migration directory.",
  );
  process.exitCode = 1;
});
