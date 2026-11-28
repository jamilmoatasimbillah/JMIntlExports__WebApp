import "server-only";

import { randomUUID } from "node:crypto";

import { getPostgresPool } from "@/shared/database/postgres";
import { AdminError } from "@/shared/utils/admin-error";

export interface ProductDraft {
  id: string;
  name: string;
  description: string;
  price: string;
  currency: string;
  revision: string;
  product_id: string | null;
  has_image: boolean;
  image_attached: boolean;
}
const columns =
  "id,name,description,price,currency,revision,product_id,(image_bytes IS NOT NULL) AS has_image,image_attached";

export async function getDraft(id: string): Promise<ProductDraft> {
  const result = await getPostgresPool().query<ProductDraft>(
    `SELECT ${columns} FROM product_drafts WHERE id=$1`,
    [id],
  );
  if (!result.rows[0]) throw new AdminError("Draft not found.");
  return result.rows[0];
}

export async function listDrafts() {
  return (
    await getPostgresPool().query<ProductDraft>(
      `SELECT ${columns} FROM product_drafts WHERE product_id IS NULL OR (image_bytes IS NOT NULL AND NOT image_attached) ORDER BY updated_at DESC`,
    )
  ).rows;
}

export async function saveDraft(
  id: string,
  expected: string | null,
  values: {
    name: string;
    description: string;
    price: string;
    currency: string;
  },
) {
  const client = await getPostgresPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      id,
    ]);
    const receipt = await client.query(
      "SELECT 1 FROM admin_product_creations WHERE request_id=$1",
      [id],
    );
    if (receipt.rowCount)
      throw new AdminError(
        "Publication has started. Reload and review the product before editing.",
      );
    if (expected) {
      const changed = await client.query(
        "UPDATE product_drafts SET name=$1,description=$2,price=$3,currency=$4,revision=$5,updated_at=now() WHERE id=$6 AND revision=$7 AND product_id IS NULL",
        [
          values.name,
          values.description,
          values.price,
          values.currency,
          randomUUID(),
          id,
          expected,
        ],
      );
      if (!changed.rowCount)
        throw new AdminError("Draft changed. Reload before saving.");
    } else {
      await client.query(
        "INSERT INTO product_drafts(id,name,description,price,currency,revision) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING",
        [
          id,
          values.name,
          values.description,
          values.price,
          values.currency,
          randomUUID(),
        ],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return getDraft(id);
}

export async function saveDraftImage(
  id: string,
  expected: string,
  bytes: Uint8Array,
  type: string,
) {
  const client = await getPostgresPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      id,
    ]);
    if (
      (
        await client.query(
          "SELECT 1 FROM admin_product_creations WHERE request_id=$1",
          [id],
        )
      ).rowCount
    )
      throw new AdminError(
        "Publication has started. Use the published product to upload another image.",
      );
    const updated = await client.query(
      "UPDATE product_drafts SET image_bytes=$1,image_type=$2,image_attached=false,revision=$3,updated_at=now() WHERE id=$4 AND revision=$5 AND product_id IS NULL",
      [Buffer.from(bytes), type, randomUUID(), id, expected],
    );
    if (!updated.rowCount)
      throw new AdminError("Draft changed. Reload before uploading.");
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return getDraft(id);
}

export async function draftImage(id: string) {
  return (
    await getPostgresPool().query<{
      image_bytes: Buffer | null;
      image_type: string | null;
    }>("SELECT image_bytes,image_type FROM product_drafts WHERE id=$1", [id])
  ).rows[0];
}
