import "server-only";

import { AdminError } from "@/shared/utils/admin-error";

import { randomUUID } from "node:crypto";

import { getMysqlPool } from "@/shared/database/mysql";
import { categorySchema, type Category } from "@/shared/types/admin";

export async function listCategories(): Promise<Category[]> {
  const pool = getMysqlPool();
  const result = await pool.query<Omit<Category, "product_ids">>(
    "SELECT id,name,slug FROM product_categories ORDER BY name,id",
  );
  const links = await pool.query<{ category_id: string; product_id: string }>(
    "SELECT category_id,product_id FROM product_category_links UNION SELECT category_id,product_id FROM catalogue_product_categories ORDER BY product_id",
  );
  return result.rows.map((category) => ({ ...category,
    product_ids: links.rows.filter((link) => link.category_id === category.id).map((link) => link.product_id),
  }));
}

export async function saveCategory(id: string | undefined, input: unknown) {
  const values = categorySchema.parse(input);

  try {
    if (id) {
      const result = await getMysqlPool().query(
        "UPDATE product_categories SET name=$1,slug=$2 WHERE id=$3",
        [values.name, values.slug, id],
      );

      if (!result.rowCount)
        throw new AdminError(
          "Category no longer exists. Reload and try again.",
        );
    } else {
      await getMysqlPool().query(
        "INSERT INTO product_categories(id,name,slug) VALUES($1,$2,$3)",
        [randomUUID(), values.name, values.slug],
      );
    }
  } catch (error) {
    if ((error as { code?: string }).code === "ER_DUP_ENTRY")
      throw new AdminError("That category slug is already in use.");
    throw error;
  }
}

export async function deleteCategory(id: string) {
  await getMysqlPool().query("DELETE FROM product_categories WHERE id=$1", [
    id,
  ]);
}

export async function assignCategories(
  productId: string,
  categoryIds: string[],
) {
  const client = await getMysqlPool().connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT GET_LOCK(SHA2(CONCAT('jm:0:', $1),256),10) AS locked",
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
