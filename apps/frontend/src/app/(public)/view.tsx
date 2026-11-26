import { connection } from "next/server";

import { Catalog } from "@/features/catalog/components/Catalog";
import { loadCatalog } from "@/features/catalog/loadCatalog";

interface HomeViewProps {
  searchParams?: Promise<{ page?: string | string[] }>;
}

export async function HomeView({ searchParams }: HomeViewProps) {
  await connection();
  const params = await searchParams;
  const requestedPage = Number(params?.page ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const data = await loadCatalog(page);

  return <Catalog {...data} />;
}
