import "server-only";

import { getAdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import { StorefrontApi } from "@/shared/api/storefront.api";
import { verifyPostgresConnection } from "@/shared/database/postgres";
import { logConnectionChecks } from "@/shared/startup/diagnostics";

export async function checkStartupConnections(): Promise<void> {
  await logConnectionChecks([
    {
      service: "PostgreSQL",
      guidance: "Check PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD and database availability.",
      check: verifyPostgresConnection,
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
