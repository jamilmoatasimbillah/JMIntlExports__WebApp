import "server-only";

import { isTestApp } from "@/shared/config/app-environment";

import { getMysqlPool } from "@/shared/database/mysql";
import { catalogueProduct } from "@/shared/database/catalogue";
import { currencyDigits } from "@/shared/utils/admin-catalogue";
import { z } from "zod";
import type { CatalogueProduct } from "@/shared/types/catalogue";
import type { Catalog, StorefrontProduct } from "@/shared/types/storefront";

export async function localStorefrontCatalog(
  page: number,
  categorySlug: string,
) {
  const pool = getMysqlPool();
  const where = `p.is_test=${isTestApp() ? 1 : 0} AND p.status='published' AND ($1='' OR EXISTS(SELECT 1 FROM catalogue_product_categories pc JOIN product_categories c ON c.id=pc.category_id WHERE pc.product_id=p.id AND c.slug=$1))`;
  const count = (
    await pool.query<{ count: number }>(
      `SELECT count(*) AS count FROM catalogue_products p WHERE ${where}`,
      [categorySlug],
    )
  ).rows[0].count;
  const currentPage = Math.min(page, Math.max(1, Math.ceil(count / 12)));
  const ids = (
    await pool.query<{ id: string }>(
      `SELECT p.id FROM catalogue_products p WHERE ${where} ORDER BY p.name,p.id LIMIT 12 OFFSET $2`,
      [categorySlug, (currentPage - 1) * 12],
    )
  ).rows;
  const products: StorefrontProduct[] = await Promise.all(
    ids.map(async ({ id }) => {
      const local = await catalogueProduct(id);
      return storefrontProduct(local);
    }),
  );
  const categories = (
    await pool.query<{ name: string; slug: string }>(
      `SELECT c.name,c.slug FROM product_categories c WHERE EXISTS(SELECT 1 FROM catalogue_product_categories pc JOIN catalogue_products p ON p.id=pc.product_id WHERE pc.category_id=c.id AND p.status='published' AND p.is_test=${isTestApp() ? 1 : 0}) ORDER BY c.name,c.id`,
    )
  ).rows;
  return {
    catalog: {
      products,
      count,
      page: currentPage,
      pageSize: 12,
      currencyCode: "",
      testMode: false,
      paymentsAvailable: true,
    } satisfies Catalog,
    categories,
  };
}

function storefrontProduct(local: CatalogueProduct): StorefrontProduct {
  return {
        id: local.id,
        title: local.name,
        subtitle: local.description || null,
        thumbnail: local.images[0]?.url ?? null,
        images: local.images.map((image, index) => ({
          url: image.url,
          order: index,
          type: "image",
        })),
        type: { value: "physical" },
        is_available: true,
        purchasable: true,
        custom_fields: [],
        variants: local.variants
          .filter((variant) => variant.active)
          .map((variant) => ({
            id: variant.id,
            product_id: local.id,
            title: variant.label,
            is_available:
              !!variant.checkout_reference_id &&
              (variant.checkout_policy === "admin_confirmation" ||
                (variant.sync_state === "synced" &&
                  !variant.order_review &&
                  variant.on_hand > 0)),
            manage_inventory: true,
            inventory_quantity: null,
            max_order_quantity: 10000,
            prices: [
              {
                amount: variant.price_minor,
                sale_amount: null,
                currency_code: local.currency.toLowerCase(),
                currency: {
                  code: local.currency,
                  decimal_digits: currencyDigits(local.currency),
                },
              },
            ],
          })),
      };
}

export async function localStorefrontProduct(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const found = await getMysqlPool().query<{ id: string }>(
    `SELECT id FROM catalogue_products WHERE id=$1 AND status='published' AND is_test=$2`,
    [id, isTestApp()],
  );
  if (!found.rows.length) return null;
  const local = await catalogueProduct(id);
  if (local.status !== "published") return null;
  return storefrontProduct(local);
}
