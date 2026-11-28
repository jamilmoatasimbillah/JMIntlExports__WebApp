import "server-only";

import type { PoolClient } from "pg";

import { getPostgresPool } from "@/shared/database/postgres";
import type { StockObservation } from "@/shared/types/stock";

// A session lock spans the provider read and persistence, without a long transaction.
export async function withStockLock<T>(storeId: string, variantId: string, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPostgresPool().connect();
  let locked = false;

  try {
    locked = (await client.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock(hashtextextended($1, 6)) AS locked",
      [`${storeId}:${variantId}`],
    )).rows[0].locked;
    if (!locked) throw new Error("Stock is being refreshed. Retry shortly.");

    return await work(client);
  } finally {
    try {
      if (locked) await client.query("SELECT pg_advisory_unlock(hashtextextended($1, 6))", [`${storeId}:${variantId}`]);
      client.release();
    } catch {
      client.release(true);
    }
  }
}

export async function persistStock(client: Pick<PoolClient, "query">, storeId: string, value: StockObservation): Promise<string> {
  const quantity = value.quantity !== null && Number.isSafeInteger(value.quantity) && value.quantity >= 0 && value.quantity <= 2147483647 ? value.quantity : null;
  const result = await client.query<{ checked_at: Date }>(
    `INSERT INTO variant_stock_snapshots(store_id,variant_id,product_id,manage_inventory,available_quantity,provider_available,checked_at,attempted_at,refresh_outcome)
     VALUES($1,$2,$3,$4,$5,$6,clock_timestamp(),clock_timestamp(),'confirmed')
     ON CONFLICT(store_id,variant_id) DO UPDATE SET product_id=$3,manage_inventory=$4,available_quantity=$5,provider_available=$6,
     checked_at=clock_timestamp(),attempted_at=clock_timestamp(),refresh_outcome='confirmed' RETURNING checked_at`,
    [storeId, value.variantId, value.productId, value.manageInventory, quantity, value.available],
  );

  return result.rows[0].checked_at.toISOString();
}

export async function markStockFailed(client: Pick<PoolClient, "query">, storeId: string, variantId: string) {
  await client.query(
    "UPDATE variant_stock_snapshots SET attempted_at=clock_timestamp(),refresh_outcome='failed' WHERE store_id=$1 AND variant_id=$2",
    [storeId, variantId],
  );
}

export async function readProductStock(productId: string) {
  return (await getPostgresPool().query<{
    variant_id: string; available_quantity: number | null; checked_at: Date | null; refresh_outcome: string;
  }>("SELECT variant_id,available_quantity,checked_at,refresh_outcome FROM variant_stock_snapshots WHERE store_id=$1 AND product_id=$2", [process.env.HOSTINGER_STORE_ID, productId])).rows.map((row) => ({
    variantId: row.variant_id,
    quantity: row.available_quantity,
    checkedAt: row.checked_at?.toISOString() ?? null,
    stale: row.refresh_outcome !== "confirmed" || !row.checked_at || Date.now() - row.checked_at.getTime() > 60_000,
  }));
}
