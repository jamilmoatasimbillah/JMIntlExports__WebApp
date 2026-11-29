import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";

async function main() {
  const { values } = parseArgs({
    options: {
      "env-file": { type: "string" },
      "mysql-host": { type: "string" },
    },
  });

  if (values["env-file"]) {
    loadEnvFile(values["env-file"]);
  }

  if (values["mysql-host"]) {
    process.env.MYSQL_HOST = values["mysql-host"];
  }

  const { getHostingerApi } = await import("@/shared/api/hostinger.api");
  const { verifyMysqlConnection, closeMysqlPool } = await import("@/shared/database/mysql");
  const results = await Promise.allSettled([
    Promise.resolve().then(() => getHostingerApi().getConfiguredStore()),
    verifyMysqlConnection(),
  ]);

  for (const [index, result] of results.entries()) {
    const service = index === 0 ? "Hostinger" : "MySQL";

    if (result.status === "fulfilled") {
      console.log(`${service}: connected.`);
    } else {
      // Provider errors are sanitized; avoid logging unknown errors or request objects.
      console.error(`${service}: connection check failed. Verify its credentials, configuration, and availability.`);
      process.exitCode = 1;
    }
  }

  await closeMysqlPool();
}

main().catch(() => {
  console.error("Integration check failed. Verify the environment file and required settings.");
  process.exitCode = 1;
});
