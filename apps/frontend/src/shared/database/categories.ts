import "server-only";

import { AdminError } from "@/shared/utils/admin-error";

import { randomUUID } from "node:crypto";

import { getPostgresPool } from "@/shared/database/postgres";
import { categorySchema, type Category } from "@/shared/types/admin";

export async function listCategories(): Promise<Category[]> {
  const result = await getPostgresPool().query<Category>(
    `SELECT c.id, c.name, c.slug, COALESCE(array_agg(l.product_id ORDER BY l.product_id)
     FILTER (WHERE l.product_id IS NOT NULL), '{}') AS product_ids
     FROM product_categories c LEFT JOIN (SELECT category_id,product_id FROM product_category_links UNION SELECT category_id,product_id::text FROM catalogue_product_categories) l ON l.category_id=c.id
     GROUP BY c.id ORDER BY c.name, c.id`,
  );

  return result.rows;
}

export async function saveCategory(id: string | undefined, input: unknown) {
  const values = categorySchema.parse(input);

  try {
    if (id) {
      const result = await getPostgresPool().query(
        "UPDATE product_categories SET name=$1,slug=$2 WHERE id=$3",
        [values.name, values.slug, id],
      );

      if (!result.rowCount)
        throw new AdminError(
          "Category no longer exists. Reload and try again.",
        );
    } else {
      await getPostgresPool().query(
        "INSERT INTO product_categories(id,name,slug) VALUES($1,$2,$3)",
        [randomUUID(), values.name, values.slug],
      );
    }
  } catch (error) {
    if ((error as { code?: string }).code === "23505")
      throw new AdminError("That category slug is already in use.");
    throw error;
  }
}

export async function deleteCategory(id: string) {
  await getPostgresPool().query("DELETE FROM product_categories WHERE id=$1", [
    id,
  ]);
}

export async function assignCategories(
  productId: string,
  categoryIds: string[],
) {
  const client = await getPostgresPool().connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [productId],
    );
    await client.query(
      "DELETE FROM product_category_links WHERE product_id=$1",
      [productId],
    );

    for (const id of categoryIds) {
      await client.query(
        "INSERT INTO product_category_links(category_id,product_id) VALUES($1,$2)",
        [id, productId],
      );
    }

    await client.query("COMMIT");
  } catch {
    await client.query("ROLLBACK");
    throw new AdminError(
      "Category assignments could not be saved. Reload categories and retry.",
    );
  } finally {
    client.release();
  }
}
