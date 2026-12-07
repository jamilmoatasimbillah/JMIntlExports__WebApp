import { connection } from "next/server";

import { Catalog } from "@/features/catalog/components/Catalog";
import { loadCatalog } from "@/features/catalog/loadCatalog";

interface ProductListViewProps {
  searchParams?: Promise<{
    page?: string | string[];
    category?: string | string[];
  }>;
}

export async function ProductListView({ searchParams }: ProductListViewProps) {
  await connection();
  const params = await searchParams;
  const requestedPage = Number(params?.page ?? 1);
  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0 &&
    requestedPage <= 10000
      ? requestedPage
      : 1;
  const category =
    typeof params?.category === "string" ? params.category.slice(0, 100) : "";
  const data = await loadCatalog(page, category);

  return <Catalog {...data} />;
}
