import { connection } from "next/server";

import { Catalog } from "@/features/catalog/components/Catalog";
import { loadCatalog } from "@/features/catalog/loadCatalog";

export async function HomeView() {
  await connection();
  const data = await loadCatalog(1);

  return <Catalog {...data} preview />;
}
