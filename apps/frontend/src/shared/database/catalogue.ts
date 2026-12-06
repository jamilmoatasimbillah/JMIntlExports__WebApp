import "server-only";

import { isTestApp, assertEnvironment } from "@/shared/config/app-environment";
import { environmentName, environmentSku } from "@/shared/utils/app-environment";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "@/shared/database/mysql";

import { getMysqlPool } from "@/shared/database/mysql";
import { AdminError } from "@/shared/utils/admin-error";
import { toMinorUnits } from "@/shared/utils/admin-catalogue";
import {
  catalogueInputSchema,
  skuInputSchema,
  adjustmentSchema,
  type CatalogueProduct,
  type CatalogueVariant,
  type InventoryMovement,
} from "@/shared/types/catalogue";
import type { AdminProduct } from "@/shared/types/admin";

type Db = Pick<PoolClient, "query">;
export async function catalogueTransaction<T>(
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getMysqlPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if ((error as { code?: string }).code === "ER_DUP_ENTRY")
      throw new AdminError("That SKU or Hostinger mapping is already in use.");
    throw error;
  } finally {
    client.release();
  }
}

export function variantRow(row: CatalogueVariant): CatalogueVariant {
  return {
    ...row,
    price_minor: Number(row.price_minor),
    checked_at: row.checked_at ? new Date(row.checked_at).toISOString() : null,
  };
}
export async function catalogueProduct(
  id: string,
  db: Db = getMysqlPool(),
): Promise<CatalogueProduct> {
  const found = await db.query<CatalogueProduct>(
    `SELECT id,is_test,name,description,currency,status,revision,CAST(updated_at AS CHAR) AS automation_version,hostinger_store_id,automation_state,automation_error,category_sync_state,
     COALESCE(hostinger_catalog_id,'') AS "hostingerCatalogId",
     (SELECT a.hostinger_product_id FROM catalogue_anchors a WHERE a.product_id=catalogue_products.id) AS anchor_product_id,
     (SELECT a.store_id FROM catalogue_anchors a WHERE a.product_id=catalogue_products.id) AS anchor_store_id,
     (SELECT a.state FROM catalogue_anchors a WHERE a.product_id=catalogue_products.id) AS anchor_state
     FROM catalogue_products WHERE id=$1`,
    [id],
  );
  if (!found.rows[0]) throw new AdminError("Catalogue product not found.");
  assertEnvironment(found.rows[0].is_test);
  const variants = await db.query<CatalogueVariant>(
    `SELECT v.*,r.remote_product_id AS created_product_id,r.state AS creation_state,r.store_id AS creation_store_id
     FROM catalogue_variants v LEFT JOIN catalogue_provisioning r ON r.variant_id=v.id
     WHERE v.product_id=$1 ORDER BY v.created_at,v.id`,
    [id],
  );
  const images = await db.query<{ id: string; is_primary: boolean }>(
    "SELECT id,is_primary FROM catalogue_images WHERE product_id=$1 ORDER BY is_primary DESC,position,id",
    [id],
  );
  const categories = await db.query<{ category_id: string }>(
    "SELECT category_id FROM catalogue_product_categories WHERE product_id=$1 ORDER BY category_id",
    [id],
  );
  return {
    ...found.rows[0],
    variants: variants.rows.map(variantRow),
    images: images.rows.map((image) => ({
      ...image,
      url: `/api/catalogue/images/${image.id}`,
    })),
    categoryIds: categories.rows.map((row) => row.category_id),
  };
}

export async function saveCatalogueProduct(
  id: string,
  expected: string | null,
  input: unknown,
) {
  const values = catalogueInputSchema.parse(input);
  values.name = environmentName(values.name, isTestApp());
  // Reject unknown currencies before storing prices or creating any provider SKU.
  toMinorUnits("1", values.currency);
  await catalogueTransaction(async (client) => {
    if (!expected) {
      if (values.status !== "draft")
        throw new AdminError("Create a private catalogue draft first.");
      await client.query(
        "INSERT INTO catalogue_products(id,name,description,currency,status,revision,is_test) VALUES($1,$2,$3,$4,'draft',$5,$6) ON DUPLICATE KEY UPDATE id=id",
        [id, values.name, values.description, values.currency, randomUUID(), isTestApp()],
      );
      return;
    }
    const current = (
      await client.query(
        "SELECT * FROM catalogue_products WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (current) assertEnvironment(current.is_test);
    if (!current || current.revision !== expected)
      throw new AdminError("Product changed. Reload before saving.");
    if (
      current.currency !== values.currency &&
      (
        await client.query(
          "SELECT 1 FROM catalogue_variants WHERE product_id=$1 LIMIT 1",
          [id],
        )
      ).rowCount
    )
      throw new AdminError("Currency cannot change after adding SKUs.");
    if (
      values.status === "published" &&
      !(
        await client.query(
          "SELECT 1 FROM catalogue_variants WHERE product_id=$1 AND active LIMIT 1",
          [id],
        )
      ).rowCount
    )
      throw new AdminError(
        "Add an active variant before publishing this catalogue product.",
      );
    await client.query(
      "UPDATE catalogue_products SET name=$2,description=$3,currency=$4,status=$5,revision=$6,automation_state='pending',automation_error=NULL,updated_at=CURRENT_TIMESTAMP(6) WHERE id=$1",
      [
        id,
        values.name,
        values.description,
        values.currency,
        values.status,
        randomUUID(),
      ],
    );
    await client.query(
      "UPDATE catalogue_variants SET sync_state=CASE WHEN sync_state IN ('review','uncertain') THEN sync_state ELSE 'pending' END WHERE product_id=$1 AND checkout_reference_id IS NOT NULL",
      [id],
    );
  });
  return catalogueProduct(id);
}

export async function saveCatalogueSku(
  productId: string,
  id: string,
  expected: string | null,
  input: unknown,
) {
  const values = skuInputSchema.parse(input);
  values.sku = environmentSku(values.sku, isTestApp());
  await catalogueTransaction(async (client) => {
    const product = (
      await client.query(
        "SELECT currency,is_test FROM catalogue_products WHERE id=$1 FOR UPDATE",
        [productId],
      )
    ).rows[0];
    if (!product) throw new AdminError("Product not found.");
    assertEnvironment(product.is_test);
    const price = toMinorUnits(values.price, product.currency);
    if (price <= 0) throw new AdminError("SKU price must be positive.");
    if (!expected) {
      const existing = (
        await client.query<{ product_id: string }>(
          "SELECT product_id FROM catalogue_variants WHERE id=$1",
          [id],
        )
      ).rows[0];
      if (existing && existing.product_id !== productId)
        throw new AdminError("Variant belongs to another product.");
      if (existing) return;
      await client.query(
        "INSERT INTO catalogue_variants(id,product_id,sku,label,price_minor,active,revision,is_test) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        [
          id,
          productId,
          values.sku,
          values.label,
          price,
          values.active,
          randomUUID(),
          isTestApp(),
        ],
      );
    } else {
      const changed = await client.query(
        "UPDATE catalogue_variants SET sku=$3,label=$4,price_minor=$5,active=$6,revision=$7,sync_state=CASE WHEN checkout_reference_id IS NULL THEN 'unlinked' WHEN sync_state IN ('review','uncertain') THEN sync_state ELSE 'pending' END WHERE id=$1 AND product_id=$2 AND revision=$8",
        [
          id,
          productId,
          values.sku,
          values.label,
          price,
          values.active,
          randomUUID(),
          expected,
        ],
      );
      if (!changed.rowCount)
        throw new AdminError("SKU changed. Reload before saving.");
    }
    await client.query(
      "UPDATE catalogue_products SET revision=$2,automation_state='pending',automation_error=NULL,updated_at=CURRENT_TIMESTAMP(6) WHERE id=$1",
      [productId, randomUUID()],
    );
  });
  return catalogueProduct(productId);
}

export async function postInventoryMovement(
  client: Db,
  variant: CatalogueVariant,
  delta: number,
  reason: string,
  reference: string,
  actor: string | null,
) {
  assertEnvironment(variant.is_test);
  const previous = (
    await client.query(
      "SELECT variant_id,delta,reason,actor_id FROM inventory_movements WHERE reference=$1",
      [reference],
    )
  ).rows[0];
  if (previous) {
    if (
      previous.variant_id !== variant.id ||
      previous.delta !== delta ||
      previous.reason !== reason ||
      previous.actor_id !== actor
    )
      throw new AdminError(
        "Inventory reference was already used for a different change.",
      );
    return;
  }
  const balance = variant.on_hand + delta;
  if (!Number.isSafeInteger(balance) || balance < 0 || balance > 2147483647)
    throw new AdminError(
      "This movement would produce an invalid or negative inventory balance.",
    );
  await client.query(
    "INSERT INTO inventory_movements(id,variant_id,delta,balance_after,reason,actor_id,reference) VALUES($1,$2,$3,$4,$5,$6,$7)",
    [randomUUID(), variant.id, delta, balance, reason, actor, reference],
  );
  await client.query(
    "UPDATE catalogue_variants SET on_hand=$2,revision=$3 WHERE id=$1",
    [variant.id, balance, randomUUID()],
  );
}

export async function adjustCatalogueStock(
  id: string,
  expected: string,
  input: unknown,
  actor: string,
) {
  const values = adjustmentSchema.parse(input);
  return catalogueTransaction(async (client) => {
    // Match the product-before-variant lock order used by details/SKU saves.
    const owner = (
      await client.query<{ product_id: string }>(
        "SELECT product_id FROM catalogue_variants WHERE id=$1",
        [id],
      )
    ).rows[0];
    if (!owner) throw new AdminError("SKU not found.");
    await catalogueProduct(owner.product_id, client);
    await client.query(
      "SELECT 1 FROM catalogue_products WHERE id=$1 FOR UPDATE",
      [owner.product_id],
    );
    const row = (
      await client.query<CatalogueVariant>(
        "SELECT * FROM catalogue_variants WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (!row) throw new AdminError("SKU not found.");
    const reference = `adjustment:${values.requestId}`;
    const duplicate = (
      await client.query(
        "SELECT 1 FROM inventory_movements WHERE reference=$1",
        [reference],
      )
    ).rowCount;
    if (!duplicate && row.revision !== expected)
      throw new AdminError("Inventory changed. Reload before adjusting stock.");
    await postInventoryMovement(
      client,
      row,
      values.delta,
      values.reason,
      reference,
      actor,
    );
    if (!duplicate)
      await client.query(
        "UPDATE catalogue_variants SET sync_state=CASE WHEN checkout_reference_id IS NULL THEN 'unlinked' WHEN sync_state IN ('review','uncertain') THEN sync_state ELSE 'pending' END WHERE id=$1",
        [id],
      );
    await client.query(
      "UPDATE catalogue_products SET automation_state='pending',automation_error=NULL,updated_at=CURRENT_TIMESTAMP(6) WHERE id=$1",
      [row.product_id],
    );
    return catalogueProduct(row.product_id, client);
  });
}

export async function catalogueMovements(
  id: string,
): Promise<InventoryMovement[]> {
  const owner = (await getMysqlPool().query<{ product_id: string }>("SELECT product_id FROM catalogue_variants WHERE id=$1", [id])).rows[0];
  if (!owner) throw new AdminError("SKU not found.");
  await catalogueProduct(owner.product_id);
  return (
    await getMysqlPool().query<InventoryMovement>(
      "SELECT id,delta,balance_after,reason,reference,created_at FROM inventory_movements WHERE variant_id=$1 ORDER BY posting_sequence DESC LIMIT 50",
      [id],
    )
  ).rows.map((row) => ({
    ...row,
    created_at: new Date(row.created_at).toISOString(),
  }));
}

export async function assignCatalogueCategories(
  id: string,
  categoryIds: string[],
) {
  await catalogueTransaction(async (client) => {
    await catalogueProduct(id, client);
    if (
      !(
        await client.query(
          "SELECT 1 FROM catalogue_products WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rowCount
    )
      throw new AdminError("Product not found.");
    await client.query(
      "DELETE FROM catalogue_product_categories WHERE product_id=$1",
      [id],
    );
    for (const category of new Set(categoryIds)) {
      const row = (await client.query<{is_test: boolean}>("SELECT is_test FROM product_categories WHERE id=$1", [category])).rows[0];
      if (!row) throw new AdminError("Category not found.");
      assertEnvironment(row.is_test);
      await client.query(
        "INSERT INTO catalogue_product_categories(product_id,category_id) VALUES($1,$2)",
        [id, category],
      );
    }
  });
  return catalogueProduct(id);
}

export async function saveCatalogueImage(
  id: string,
  bytes: Uint8Array,
  type: string,
) {
  await catalogueTransaction(async (client) => {
    await catalogueProduct(id, client);
    if (
      !(
        await client.query(
          "SELECT 1 FROM catalogue_products WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rowCount
    )
      throw new AdminError("Product not found.");
    const count = (
      await client.query<{ count: number; position: number }>(
        "SELECT count(*) AS count,COALESCE(max(position),-1)+1 AS position FROM catalogue_images WHERE product_id=$1",
        [id],
      )
    ).rows[0];
    if (count.count >= 10)
      throw new AdminError("A catalogue product can hold up to 10 images.");
    await client.query(
      "INSERT INTO catalogue_images(id,product_id,image_bytes,content_type,position,is_primary) VALUES($1,$2,$3,$4,$5,$6)",
      [randomUUID(), id, bytes, type, count.position, count.count === 0],
    );
    await client.query(
      "UPDATE catalogue_products SET automation_state='pending',automation_error=NULL,updated_at=CURRENT_TIMESTAMP(6) WHERE id=$1",
      [id],
    );
  });
  return catalogueProduct(id);
}

export async function manageCatalogueImage(
  id: string,
  imageId: string,
  operation: "main" | "remove",
) {
  await catalogueTransaction(async (client) => {
    await catalogueProduct(id, client);
    await client.query(
      "SELECT 1 FROM catalogue_products WHERE id=$1 FOR UPDATE",
      [id],
    );
    const image = (
      await client.query(
        "SELECT * FROM catalogue_images WHERE id=$1 AND product_id=$2",
        [imageId, id],
      )
    ).rows[0];
    if (!image) throw new AdminError("Image not found.");
    if (operation === "main") {
      await client.query(
        "UPDATE catalogue_images SET is_primary=false WHERE product_id=$1",
        [id],
      );
      await client.query(
        "UPDATE catalogue_images SET is_primary=true WHERE id=$1",
        [imageId],
      );
    } else {
      await client.query("DELETE FROM catalogue_images WHERE id=$1", [imageId]);
      if (image.is_primary)
        await client.query(
          "UPDATE catalogue_images SET is_primary=true WHERE id=(SELECT candidate.id FROM (SELECT id FROM catalogue_images WHERE product_id=$1 ORDER BY position,id LIMIT 1) AS candidate)",
          [id],
        );
    }
    await client.query(
      "UPDATE catalogue_products SET automation_state='pending',automation_error=NULL,updated_at=CURRENT_TIMESTAMP(6) WHERE id=$1",
      [id],
    );
  });
  return catalogueProduct(id);
}

export async function listCatalogueProducts(
  page: number,
  q: string,
  status: string,
) {
  const pool = getMysqlPool();
  const where = `p.is_test=${isTestApp() ? 1 : 0} AND ($1='' OR position(lower($1) in lower(p.name))>0 OR EXISTS(SELECT 1 FROM catalogue_variants v WHERE v.product_id=p.id AND position(lower($1) in lower(v.sku))>0)) AND ($2='' OR p.status=$2)`;
  const total = (
    await pool.query<{ count: number }>(
      `SELECT count(*) AS count FROM catalogue_products p WHERE ${where}`,
      [q, status],
    )
  ).rows[0].count;
  const current = Math.min(page, Math.max(1, Math.ceil(total / 25)));
  const ids = await pool.query<{ id: string }>(
    `SELECT p.id FROM catalogue_products p WHERE ${where} ORDER BY p.updated_at DESC,p.id LIMIT 25 OFFSET $3`,
    [q, status, (current - 1) * 25],
  );
  const products = await Promise.all(
    ids.rows.map((row) => catalogueProduct(row.id)),
  );
  const data: AdminProduct[] = products.map((p) => ({
    id: p.id,
    title: p.name,
    description: p.description,
    type: "physical",
    status: p.status,
    thumbnail: p.images[0]?.url ?? null,
    variants: p.variants.map((v) => ({
      id: v.id,
      title: v.label,
      sku: v.sku,
      inventory_quantity: v.on_hand,
      manage_inventory: true,
      prices: [
        { amount: v.price_minor, sale_amount: null, currency_code: p.currency },
      ],
    })),
  }));
  return { data, meta: { total, per_page: 25, current_page: current } };
}

export async function createCatalogueWithSku(
  productInput: unknown,
  variantInput: unknown,
) {
  const product = catalogueInputSchema.parse(productInput);
  const variant = skuInputSchema.parse(variantInput);
  product.name = environmentName(product.name, isTestApp());
  variant.sku = environmentSku(variant.sku, isTestApp());
  const productId = randomUUID();
  const price = toMinorUnits(variant.price, product.currency);
  if (price <= 0) throw new AdminError("SKU price must be positive.");
  await catalogueTransaction(async (client) => {
    await client.query(
      "INSERT INTO catalogue_products(id,name,description,currency,status,revision,is_test) VALUES($1,$2,$3,$4,'draft',$5,$6)",
      [
        productId,
        product.name,
        product.description,
        product.currency,
        randomUUID(),
        isTestApp(),
      ],
    );
    await client.query(
      "INSERT INTO catalogue_variants(id,product_id,sku,label,price_minor,active,revision,is_test) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        randomUUID(),
        productId,
        variant.sku,
        variant.label,
        price,
        variant.active,
        randomUUID(),
        isTestApp(),
      ],
    );
  });
  return catalogueProduct(productId);
}
