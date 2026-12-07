"use client";

import { useEffect, useRef, useState } from "react";

import { CartApi } from "@/shared/api/cart.api";
import { ApiConnectionError } from "@/shared/api/_base.api";
import { useAppEnvironment } from "@/shared/context/AppEnvironmentContext";
import type { CartItem } from "@/shared/types/cart";
import { normalizeCart, restoreCart } from "@/shared/utils/cart";

export function useCartLogic() {
  const environment = useAppEnvironment();
  const storageKey = `jm-cart-v1-${environment}`;
  const [items, setItems] = useState<CartItem[]>([]);
  const current = useRef<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const adding = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let restored: CartItem[] = [];
    let message = "";
    try {
      restored = restoreCart(localStorage.getItem(storageKey));
    } catch {
      message =
        "Your saved cart could not be restored. You can continue with a new cart.";
    }
    current.current = restored;
    // Restore only after hydration so server and first client render agree.
    const timer = setTimeout(() => {
      setItems(restored);
      setNotice(message);
      setReady(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [storageKey]);

  const save = (next: CartItem[]) => {
    current.current = next;
    setItems(next);
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ version: 1, savedAt: Date.now(), items: next }),
      );
      return true;
    } catch {
      setNotice(
        "Your cart is available in this tab, but this browser could not save it for later.",
      );
      return false;
    }
  };

  const add = async (selected: CartItem[]) => {
    if (!ready || adding.current)
      throw new Error("Please wait for your cart to finish loading.");
    let merged: CartItem[];
    try {
      merged = normalizeCart([...current.current, ...selected]);
    } catch {
      throw new Error("Your cart supports up to 20 variants and 10,000 units of each. Review the selected quantities and your current cart.");
    }
    adding.current = true;
    setBusy(true);
    try {
      const checked = await new CartApi().review(merged, true);
      if (!checked.canCheckout) {
        const failures = checked.lines.filter((line) => !line.available);
        throw new Error(
          failures.length
            ? failures
                .map((line) => `${line.variantTitle}: ${line.message}`)
                .join(" ")
            : "Please select products in one currency.",
        );
      }
      if (save(merged)) setNotice("Selected variants added to your cart.");
    } catch (error) {
      if (error instanceof ApiConnectionError) throw new Error("We couldn’t check your selections just now. Your quantities are kept; please try again.");
      throw error;
    } finally {
      adding.current = false;
      setBusy(false);
    }
  };

  const update = (variantId: string, quantity: number) => {
    if (adding.current) return;
    save(
      normalizeCart(
        current.current.flatMap((line) =>
          line.variantId !== variantId
            ? [line]
            : quantity === 0
              ? []
              : [{ variantId, quantity }],
        ),
      ),
    );
  };

  return {
    items,
    ready,
    busy,
    notice,
    add,
    update,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
  };
}
