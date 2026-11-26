"use client";

import { useRef, useState, type FormEvent } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { StorefrontApi } from "@/shared/api/storefront.api";
import { quickCheckoutSchema, type QuickCheckoutValues, type StorefrontProduct } from "@/shared/types/storefront";
import { canQuickCheckout, quantityLimit } from "@/shared/utils/storefront";

export function useLogic(product: StorefrontProduct, channelId: string, returnOrigin: string, currencyCode: string) {
  const variants = product.variants.filter((variant) => variant.prices.some((price) => price.currency_code === currencyCode));
  const initial = variants.find((variant) => variant.is_available && quantityLimit(variant) > 0) ?? variants[0];
  const form = useForm<QuickCheckoutValues>({
    resolver: zodResolver(quickCheckoutSchema),
    defaultValues: { variantId: initial?.id ?? "", quantity: 1 },
  });
  const variantId = useWatch({ control: form.control, name: "variantId" });
  const quantity = useWatch({ control: form.control, name: "quantity" });
  const variant = variants.find((item) => item.id === variantId);
  const price = variant?.prices.find((item) => item.currency_code === currencyCode);
  const maxQuantity = variant ? quantityLimit(variant) : 0;
  const available = canQuickCheckout(product) && !!variant?.is_available && maxQuantity > 0 && !!price;
  const checkoutPending = useRef(false);
  const [error, setError] = useState("");
  const [redirecting, setRedirecting] = useState(false);

  const checkout = async (event: FormEvent<HTMLFormElement>) => {
    await form.handleSubmit(async (values) => {
      if (checkoutPending.current) return;

      setError("");

      if (!available || values.quantity > maxQuantity) {
        form.setError("quantity", { message: available ? `Choose ${maxQuantity} or fewer.` : "This option is currently unavailable." });
        return;
      }

      checkoutPending.current = true;

      try {
        const url = await new StorefrontApi(channelId).quickCheckout(values, returnOrigin);
        setRedirecting(true);
        window.location.assign(url);
      } catch {
        checkoutPending.current = false;
        setRedirecting(false);
        setError("Checkout could not open. Please try again. Availability and prices are checked again at checkout.");
      }
    })(event);
  };

  return { form, variants, variant, price, quantity, maxQuantity, available, error, checkout, busy: form.formState.isSubmitting || redirecting };
}
