import { requireAdminPage } from "@/shared/auth/session";
import { Orders } from "@/features/admin/components/Orders";

export default async function OrdersView() {
  await requireAdminPage();

  return <Orders />;
}
