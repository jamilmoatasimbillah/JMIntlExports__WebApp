import type { ReactNode } from "react";

import { CartProvider } from "@/shared/controllers/cart.controller";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>;
}
