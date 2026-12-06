import "server-only";

import { getAdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import { StorefrontApi } from "@/shared/api/storefront.api";
import { verifyMysqlConnection } from "@/shared/database/mysql";
import { logConnectionChecks } from "@/shared/startup/diagnostics";

export async function checkStartupConnections(): Promise<void> {
  await logConnectionChecks([
    {
      service: "MySQL",
      guidance: "Check MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD and database availability.",
      check: verifyMysqlConnection,
    },
    {
      service: "Hostinger storefront",
      guidance: "Check HOSTINGER_SALES_CHANNEL_ID and public API availability.",
      check: async () => {
        await new StorefrontApi(
          process.env.HOSTINGER_SALES_CHANNEL_ID?.trim() ?? "",
        ).verifyConnection();
      },
    },
    {
      service: "Hostinger management",
      guidance: "Check HOSTINGER_API_TOKEN, HOSTINGER_STORE_ID, token permissions and management API availability.",
      check: async () => {
        await getAdminCatalogueApi().list();
      },
    },
  ]);
}
