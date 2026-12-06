import "server-only";

export type DatabaseEngine = "mysql" | "mariadb";

export function databaseEngine(version: string): DatabaseEngine {
  return /mariadb/i.test(version) ? "mariadb" : "mysql";
}

// Preserve source files/checksums. Only the known MySQL DDL differences are
// adapted on MariaDB; application queries retain the same parameterized SQL.
export function migrationSql(sql: string, engine: DatabaseEngine): string {
  if (engine === "mysql") return sql;

  // MariaDB column-level CHECKs cannot be dropped as table constraints.
  // Redefining the same column removes that inline check before 0012 adds
  // its explicitly named character-count replacement; indexes are retained.
  const inlineChecks: Record<string, string> = {
    product_categories_chk_1: "name varchar(255) NOT NULL",
    catalogue_products_chk_1: "name varchar(255) NOT NULL",
    catalogue_variants_chk_1: "sku varchar(255) NOT NULL",
    catalogue_variants_chk_2: "label varchar(255) NOT NULL",
    inventory_movements_chk_3: "reason text NOT NULL",
    catalogue_sync_reviews_chk_1: "reason text NOT NULL",
    order_events_chk_2: "summary text NOT NULL",
  };

  return sql
    .replace("primary_draft_id char(36) GENERATED ALWAYS AS (CASE WHEN is_primary THEN draft_id ELSE NULL END) VIRTUAL, ADD UNIQUE KEY draft_product_images_primary(primary_draft_id)", "primary_draft_id tinyint GENERATED ALWAYS AS (CASE WHEN is_primary THEN 1 ELSE NULL END) VIRTUAL, ADD UNIQUE KEY draft_product_images_primary(draft_id,primary_draft_id)")
    .replace("primary_product_id char(36) GENERATED ALWAYS AS (CASE WHEN is_primary THEN product_id ELSE NULL END) VIRTUAL, ADD UNIQUE KEY catalogue_one_main_image(primary_product_id)", "primary_product_id tinyint GENERATED ALWAYS AS (CASE WHEN is_primary THEN 1 ELSE NULL END) VIRTUAL, ADD UNIQUE KEY catalogue_one_main_image(product_id,primary_product_id)")
    .replace(/REGEXP_LIKE\((\w+),\s*('(?:''|[^'])*')\)/g, "($1 REGEXP BINARY $2)")
    .replace(/DROP CHECK (\w+)/g, (_match, name: string) => inlineChecks[name] ? `MODIFY COLUMN ${inlineChecks[name]}` : `DROP CONSTRAINT ${name}`);
}
