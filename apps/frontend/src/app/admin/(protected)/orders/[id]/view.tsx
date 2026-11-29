import { notFound } from "next/navigation";

import { requireAdminPage } from "@/shared/auth/session";
import { identifierSchema } from "@/shared/types/admin";
import { OrderDetails } from "@/features/admin/components/OrderDetails";

export default async function View({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  if (!identifierSchema.safeParse(id).success) notFound();

  return <OrderDetails id={id} />;
}
