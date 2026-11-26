import "server-only";

import { StorefrontApi } from "@/shared/api/storefront.api";

export async function loadCatalog(page: number) {
  const channelId = process.env.HOSTINGER_SALES_CHANNEL_ID?.trim() ?? "";
  const returnOrigin = process.env.HOSTINGER_STORE_URL?.trim() ?? "";

  try {
    const url = new URL(returnOrigin);

    if (url.protocol !== "https:") throw new Error("Invalid storefront URL.");

    const catalog = await new StorefrontApi(channelId).getCatalog(page);

    return { catalog, channelId, returnOrigin: url.origin, error: false as const };
  } catch {
    return { catalog: null, channelId: "", returnOrigin: "", error: true as const };
  }
}
