import "server-only";

import { isTestApp, assertEnvironment } from "@/shared/config/app-environment";
import { environmentName } from "@/shared/utils/app-environment";

import { AdminError } from "@/shared/utils/admin-error";

import { randomUUID } from "node:crypto";

import { getMysqlPool } from "@/shared/database/mysql";
import { categorySchema, type Category } from "@/shared/types/admin";

export async function listCategories(): Promise<Category[]> {
  const pool = getMysqlPool();
  const result = await pool.query<Omit<Category, "product_ids">>(
    `SELECT id,name,slug FROM product_categories WHERE is_test=${isTestApp() ? 1 : 0} ORDER BY name,id`,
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
  values.name = environmentName(values.name, isTestApp(), 100);
  if (isTestApp() && !values.slug.startsWith("test-")) values.slug = `test-${values.slug}`;
  if (values.slug.length > 100) throw new AdminError("Category slug is too long including its test prefix.");
  if (id) await assertCategoryEnvironment(id);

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
        "INSERT INTO product_categories(id,name,slug,is_test) VALUES($1,$2,$3,$4)",
        [randomUUID(), values.name, values.slug, isTestApp()],
      );
    }
  } catch (error) {
    if ((error as { code?: string }).code === "ER_DUP_ENTRY")
      throw new AdminError("That category slug is already in use.");
    throw error;
  }
}

export async function deleteCategory(id: string) {
  await assertCategoryEnvironment(id);
  await getMysqlPool().query("DELETE FROM product_categories WHERE id=$1", [
    id,
  ]);
}

export async function assignCategories(
  productId: string,
  categoryIds: string[],
) {
  for (const id of categoryIds) await assertCategoryEnvironment(id);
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

async function assertCategoryEnvironment(id: string) {
  const row = (await getMysqlPool().query<{is_test: boolean}>("SELECT is_test FROM product_categories WHERE id=$1", [id])).rows[0];
  if (!row) throw new AdminError("Category not found.");
  assertEnvironment(row.is_test);
}
