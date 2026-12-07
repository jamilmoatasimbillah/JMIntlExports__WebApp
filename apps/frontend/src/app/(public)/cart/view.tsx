import { Cart } from "@/features/cart/Cart";
import { StoreLayout } from "@/features/catalog/components/StoreLayout";

export function CartView() {
  return (
    <StoreLayout>
      <Cart />
    </StoreLayout>
  );
}
