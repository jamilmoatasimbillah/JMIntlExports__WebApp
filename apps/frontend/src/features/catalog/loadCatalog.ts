import "server-only";

import { StorefrontApi } from "@/shared/api/storefront.api";
import { listCategories } from "@/shared/database/categories";

export async function loadCatalog(page: number, categorySlug = "") {
  const channelId = process.env.HOSTINGER_SALES_CHANNEL_ID?.trim() ?? "";
  const returnOrigin = process.env.HOSTINGER_STORE_URL?.trim() ?? "";
  let categories: { name: string; slug: string }[] = [];
  let categoryError = false;
  let activeCategory = "";

  try {
    const url = new URL(returnOrigin);

    if (url.protocol !== "https:") throw new Error("Invalid storefront URL.");

    const api = new StorefrontApi(channelId);
    let selection;

    try {
      const local = await listCategories();

      if (local.some((category) => category.product_ids.length)) {
        // Enumerate the public sales channel, never the private management catalogue.
        const publicProducts = await api.getPublicProducts();
        const publicIds = new Set(publicProducts.map((product) => product.id));
        categories = local
          .filter((category) =>
            category.product_ids.some((id) => publicIds.has(id)),
          )
          .map(({ name, slug }) => ({ name, slug }));
        const chosen = local.find((category) => category.slug === categorySlug);

        if (categorySlug) {
          const ids = new Set(chosen?.product_ids ?? []);
          selection = publicProducts.filter((product) => ids.has(product.id));
          activeCategory = categorySlug;
        }
      } else if (categorySlug) {
        selection = [];
        activeCategory = categorySlug;
      }
    } catch {
      categoryError = true;
      categories = [];
      selection = undefined;
    }

    const catalog = await api.getCatalog(
      categoryError && categorySlug ? 1 : page,
      selection,
    );

    return {
      catalog,
      channelId,
      returnOrigin: url.origin,
      error: false as const,
      categories,
      categoryError,
      activeCategory,
    };
  } catch {
    return {
      catalog: null,
      channelId: "",
      returnOrigin: "",
      error: true as const,
      categories: [],
      categoryError,
      activeCategory: "",
    };
  }
}
