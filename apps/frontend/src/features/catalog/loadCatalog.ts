import "server-only";

import { localStorefrontCatalog } from "@/shared/database/catalogue-storefront";

export async function loadCatalog(page: number, categorySlug = "") {
  try {
    const result = await localStorefrontCatalog(page, categorySlug);
    return {
      ...result,
      channelId: "",
      returnOrigin: "",
      error: false as const,
      categoryError: false,
      activeCategory: categorySlug,
    };
  } catch {
    return {
      catalog: null,
      categories: [],
      channelId: "",
      returnOrigin: "",
      error: true as const,
      categoryError: false,
      activeCategory: categorySlug,
    };
  }
}
