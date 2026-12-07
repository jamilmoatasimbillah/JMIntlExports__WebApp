"use client";

import { useEffect, useRef, useState } from "react";

import { CartApi } from "@/shared/api/cart.api";
import { ApiConnectionError } from "@/shared/api/_base.api";
import { useCart } from "@/shared/controllers/cart.controller";
import { useAppEnvironment } from "@/shared/context/AppEnvironmentContext";
import type { CartCheckout, CartReview } from "@/shared/types/cart";

export function useLogic() {
  const cart = useCart();
  const environment = useAppEnvironment();
  const snapshot = JSON.stringify(cart.items);
  const [result, setResult] = useState<{
    snapshot: string;
    review: CartReview;
  } | null>(null);
  const [failed, setFailed] = useState("");
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const guard = useRef(false);
  const receipt = useRef<{ input: string; key: string } | null>(null);
  const [uncertain, setUncertain] = useState(false);

  useEffect(() => {
    if (!cart.ready || !cart.items.length) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const review = await new CartApi().review(JSON.parse(snapshot));
        if (!cancelled) {
          setResult({ snapshot, review });
          setFailed("");
        }
      } catch {
        if (!cancelled) setFailed(snapshot);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [snapshot, cart.ready, cart.items.length, retry]);

  const review = result?.snapshot === snapshot ? result.review : null;
  const loading =
    cart.ready && !!cart.items.length && !review && failed !== snapshot;
  const refresh = () => {
    setResult(null);
    setFailed("");
    setRetry((value) => value + 1);
  };
  const checkout = async () => {
    if (guard.current || !review?.canCheckout) return;
    const input: CartCheckout = {
      items: review.lines.map((line) => ({
        variantId: line.variantId,
        quantity: line.quantity,
        amount: line.price!.sale_amount ?? line.price!.amount,
        currency: line.price!.currency_code.toUpperCase(),
      })),
    };
    const serialized = JSON.stringify(input);
    // Persist the receipt across refresh/navigation, including an uncertain response.
    const storageKey = `jm-cart-checkout-${environment}-${snapshot}`;
    try {
      if (!receipt.current || receipt.current.input !== serialized) {
        const stored = sessionStorage.getItem(storageKey);
        const parsed = stored ? JSON.parse(stored) : null;
        receipt.current =
          parsed?.input === serialized && typeof parsed.key === "string"
            ? parsed
            : { input: serialized, key: crypto.randomUUID() };
      }
      sessionStorage.setItem(storageKey, JSON.stringify(receipt.current));
    } catch {
      if (receipt.current?.input !== serialized)
        receipt.current = { input: serialized, key: crypto.randomUUID() };
    }
    guard.current = true;
    setBusy(true);
    setError("");
    try {
      const url = await new CartApi().checkout(input, receipt.current!.key);
      window.location.assign(url);
    } catch (failure) {
      guard.current = false;
      setBusy(false);
      if (
        failure instanceof ApiConnectionError &&
        [400, 404, 409, 422].includes(failure.status ?? 0)
      ) {
        receipt.current = null;
        try {
          sessionStorage.removeItem(storageKey);
        } catch {
          /* Cart still works in memory. */
        }
        setUncertain(false);
        setError(
          "Your cart changed or an item is unavailable. Review the refreshed prices and quantities before trying again.",
        );
        refresh();
      } else {
        setUncertain(true);
        setError(
          "Checkout could not be confirmed. Check any open checkout before retrying. Retrying this unchanged cart reuses the same request.",
        );
      }
    }
  };

  return {
    ...cart,
    review,
    loading,
    loadError: failed === snapshot,
    refresh,
    checkout,
    error,
    checkingOut: busy,
    uncertain,
  };
}
