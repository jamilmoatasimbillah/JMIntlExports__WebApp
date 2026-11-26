import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";

async function main() {
  const { values } = parseArgs({
    options: {
      "env-file": { type: "string" },
      "pg-host": { type: "string" },
    },
  });

  if (values["env-file"]) {
    loadEnvFile(values["env-file"]);
  }

  if (values["pg-host"]) {
    process.env.PGHOST = values["pg-host"];
  }

  const { getHostingerApi } = await import("@/shared/api/hostinger.api");
  const { verifyPostgresConnection, closePostgresPool } = await import("@/shared/database/postgres");
  const results = await Promise.allSettled([
    Promise.resolve().then(() => getHostingerApi().getConfiguredStore()),
    verifyPostgresConnection(),
  ]);

  for (const [index, result] of results.entries()) {
    const service = index === 0 ? "Hostinger" : "PostgreSQL";

    if (result.status === "fulfilled") {
      console.log(`${service}: connected.`);
    } else {
      // Provider errors are sanitized; avoid logging unknown errors or request objects.
      console.error(`${service}: connection check failed. Verify its credentials, configuration, and availability.`);
      process.exitCode = 1;
    }
  }

  await closePostgresPool();
}

main().catch(() => {
  console.error("Integration check failed. Verify the environment file and required settings.");
  process.exitCode = 1;
});
