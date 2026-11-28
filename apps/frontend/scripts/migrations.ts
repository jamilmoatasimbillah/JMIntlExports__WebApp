import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";

import {
  createMigration,
  migrationStatus,
  runMigrations,
  validateHistory,
  MigrationError,
} from "@/shared/database/migrations";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "env-file": { type: "string" },
      "pg-host": { type: "string" },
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

  if (!["status", "check", "run"].includes(command))
    throw new MigrationError(
      "Use migration:create -- name, migration:status, migration:check, or migration:run.",
    );
  if (values["adopt-legacy"] && command !== "run")
    throw new MigrationError("--adopt-legacy is supported only with run.");
  if (values["env-file"]) loadEnvFile(values["env-file"]);
  if (values["pg-host"]) process.env.PGHOST = values["pg-host"];
  const { getPostgresPool, closePostgresPool } =
    await import("@/shared/database/postgres");

  try {
    const pool = getPostgresPool();

    if (command === "run") {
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
    await closePostgresPool();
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
