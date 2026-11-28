import type { AdminProduct } from "@/shared/types/admin";
import { displayUnits } from "@/shared/utils/admin-catalogue";

export type DraftState = "all" | "private" | "review" | "live";
export function readListQuery(search: Pick<URLSearchParams, "get">) {
  const page = Number(search.get("page") ?? 1);
  const status = search.get("status") ?? "";
  const draftState = search.get("draftState") ?? "all";

  return {
    view:
      search.get("view") === "drafts"
        ? ("drafts" as const)
        : ("catalogue" as const),
    q: (search.get("q") ?? "").slice(0, 200),
    status: ["draft", "published", "archived"].includes(status) ? status : "",
    page: Number.isInteger(page) && page > 0 && page <= 10000 ? page : 1,
    draftState: (["private", "review", "live"].includes(draftState)
      ? draftState
      : "all") as DraftState,
    sort: search.get("sort") === "desc" ? "desc" : "asc",
  };
}

export function safeListReturn(
  value: string | null,
  fallback = "/admin/products",
) {
  if (!value || !value.startsWith("/admin/")) return fallback;
  try {
    const url = new URL(value, "https://local.invalid");
    if (
      url.origin !== "https://local.invalid" ||
      !["/admin/products", "/admin/categories"].includes(url.pathname)
    )
      return fallback;
    const query = readListQuery(url.searchParams);
    const params = new URLSearchParams({
      q: query.q,
      page: String(query.page),
    });
    if (url.pathname === "/admin/products") {
      params.set("view", query.view);
      if (query.view === "drafts") params.set("draftState", query.draftState);
      else params.set("status", query.status);
    } else params.set("sort", query.sort);
    return `${url.pathname}?${params}`;
  } catch {
    return fallback;
  }
}

export function productPrices(product: AdminProduct): string[] {
  const amounts = new Map<string, number[]>();
  for (const variant of product.variants ?? [])
    for (const price of variant.prices) {
      const currency = price.currency_code.toUpperCase();
      amounts.set(currency, [
        ...(amounts.get(currency) ?? []),
        price.sale_amount ?? price.amount,
      ]);
    }
  return [...amounts].map(([currency, values]) => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    return `${currency} ${displayUnits(min, currency)}${max !== min ? `–${displayUnits(max, currency)}` : ""}`;
  });
}

export function productStock(product: AdminProduct): string[] {
  if (!product.variants?.length) return ["Unknown"];
  const count = { positive: 0, zero: 0, untracked: 0, unknown: 0, invalid: 0 };
  for (const variant of product.variants) {
    if (!variant.manage_inventory) count.untracked++;
    else if (variant.inventory_quantity === null) count.unknown++;
    else if (variant.inventory_quantity < 0) count.invalid++;
    else if (variant.inventory_quantity === 0) count.zero++;
    else count.positive++;
  }
  return [
    count.positive && `${count.positive} in stock`,
    count.zero && `${count.zero} out of stock`,
    count.untracked && `${count.untracked} untracked`,
    count.unknown && `${count.unknown} unknown`,
    count.invalid && `${count.invalid} need review`,
  ].filter(Boolean) as string[];
}
