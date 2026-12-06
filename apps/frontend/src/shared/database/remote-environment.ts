import "server-only";

import { getMysqlPool } from "@/shared/database/mysql";
import { assertEnvironment } from "@/shared/config/app-environment";
import { AdminError } from "@/shared/utils/admin-error";

export async function assertRemoteOwnership(id: string) {
  if ((await getMysqlPool().query(
    "SELECT 1 FROM catalogue_anchors WHERE store_id=$1 AND hostinger_product_id=$2",
    [process.env.HOSTINGER_STORE_ID ?? "", id],
  )).rowCount)
    throw new AdminError("Manage this product anchor through its local catalogue product.");
  const rows = (await getMysqlPool().query<{is_test: boolean}>(
    `SELECT is_test FROM catalogue_variants WHERE store_id=$1 AND hostinger_product_id=$2
     UNION SELECT is_test FROM product_drafts WHERE product_id=$2
     UNION SELECT d.is_test FROM product_drafts d JOIN admin_product_creations c ON c.request_id=d.id WHERE c.product_id=$2`,
    [process.env.HOSTINGER_STORE_ID ?? "", id],
  )).rows;
  for (const row of rows) assertEnvironment(row.is_test);
}
