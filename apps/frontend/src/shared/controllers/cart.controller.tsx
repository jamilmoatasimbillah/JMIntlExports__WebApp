"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useCartLogic } from "@/shared/controllers/cart-useLogic";

const CartContext = createContext<ReturnType<typeof useCartLogic> | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const value = useCartLogic();

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("CartProvider is required.");
  return context;
}
