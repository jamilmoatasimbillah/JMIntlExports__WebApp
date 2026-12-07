"use client";

import Link from "next/link";

import { useCart } from "@/shared/controllers/cart.controller";

export function CartLink() {
  const cart = useCart();

  return (
    <Link
      href="/cart"
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#244b3f]/25 px-4 text-sm font-medium hover:bg-[#eeeee5]"
      aria-label={cart.ready ? `Cart, ${cart.count} items` : "Cart loading"}
    >
      Cart{" "}
      <span
        className="min-w-5 rounded-full bg-[#244b3f] px-1.5 py-0.5 text-center text-[11px] text-white"
        aria-live="polite"
      >
        {cart.ready ? cart.count : "…"}
      </span>
    </Link>
  );
}
