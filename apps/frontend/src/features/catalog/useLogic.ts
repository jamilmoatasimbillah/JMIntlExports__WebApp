"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { CheckoutApi } from "@/shared/api/checkout.api";
import { ApiConnectionError } from "@/shared/api/_base.api";
import {
  quickCheckoutSchema,
  type QuickCheckoutValues,
  type StorefrontProduct,
} from "@/shared/types/storefront";
import type { Availability } from "@/shared/types/stock";
import { canQuickCheckout, quantityLimit } from "@/shared/utils/storefront";

export function useLogic(
  product: StorefrontProduct,
  _channelId: string,
  _returnOrigin: string,
  currencyCode: string,
) {
  const variants = product.variants.filter((variant) =>
    variant.prices.some((price) => price.currency_code === currencyCode),
  );
  const form = useForm<QuickCheckoutValues>({
    resolver: zodResolver(quickCheckoutSchema),
    defaultValues: { variantId: "", quantity: 1 },
  });
  const variantId = useWatch({ control: form.control, name: "variantId" });
  const quantity = useWatch({ control: form.control, name: "quantity" });
  const variant = variants.find((item) => item.id === variantId);
  const price = variant?.prices.find(
    (item) => item.currency_code === currencyCode,
  );
  const maxQuantity = variant ? quantityLimit(variant) : 0;
  const checkoutPending = useRef(false);
  const receipt = useRef<{ key: string; input: string } | null>(null);
  const [error, setError] = useState("");
  const [redirecting, setRedirecting] = useState(false);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [refresh, setRefresh] = useState(0);
  const matches =
    availability?.variantId === variantId &&
    availability.requestedQuantity === quantity;
  const validQuantity =
    Number.isInteger(quantity) && quantity >= 1 && quantity <= maxQuantity;
  const checkingCheckout = !!variant && validQuantity && !matches;
  const available =
    canQuickCheckout(product) &&
    !!price &&
    !!matches &&
    !!availability?.canOrder;

  useEffect(() => {
    let cancelled = false;
    if (!quickCheckoutSchema.safeParse({ variantId, quantity }).success) return;
    const timeout = setTimeout(async () => {
      try {
        const result = await new CheckoutApi().availability({
          variantId,
          quantity,
        });
        if (!cancelled) setAvailability(result);
      } catch {
        if (!cancelled)
          setAvailability({
            variantId,
            productId: product.id,
            requestedQuantity: quantity,
            canOrder: false,
            checkedAt: null,
            stale: true,
            state: "unknown",
          });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [variantId, quantity, product.id, refresh]);

  const retryAvailability = () => {
    setAvailability(null);
    setRefresh((value) => value + 1);
  };
  const availabilityText = !variantId
    ? "Select a variant to check availability"
    : !validQuantity
      ? "Enter a valid whole quantity before checkout."
      : !matches
        ? "Checking checkout…"
        : {
            in_stock: "In stock",
            awaiting_confirmation:
              "Available to order — admin confirmation follows payment.",
            out_of_stock: "Out of stock",
            insufficient_stock: "Insufficient stock for this quantity",
            untracked: "Ordering unavailable while stock is confirmed",
            unavailable: "This option is unavailable",
            unknown: "Availability unavailable. Please retry.",
          }[availability!.state];

  const checkout = async (event: FormEvent<HTMLFormElement>) => {
    await form.handleSubmit(async (values) => {
      if (checkoutPending.current || !available) return;
      setError("");
      checkoutPending.current = true;
      const input = JSON.stringify(values);
      if (!receipt.current || receipt.current.input !== input)
        receipt.current = { input, key: crypto.randomUUID() };

      try {
        const url = await new CheckoutApi().checkout(
          values,
          receipt.current.key,
        );
        setRedirecting(true);
        window.location.assign(url);
      } catch (error) {
        checkoutPending.current = false;
        setRedirecting(false);
        if (
          error instanceof ApiConnectionError &&
          [400, 404, 409, 422].includes(error.status ?? 0)
        ) {
          receipt.current = null;
          retryAvailability();
          setError(
            "Availability changed. Review the stock status and quantity before trying again.",
          );
        } else {
          setError(
            "Checkout could not be confirmed. Review any open checkout before retrying. Your selection has been kept.",
          );
        }
      }
    })(event);
  };

  return {
    form,
    variants,
    variant,
    price,
    quantity,
    maxQuantity,
    available,
    availabilityText,
    retryAvailability,
    checkingCheckout,
    validQuantity,
    canRetry: !!variant && validQuantity && !!matches && !available,
    error,
    checkout,
    busy: form.formState.isSubmitting || redirecting,
  };
}
