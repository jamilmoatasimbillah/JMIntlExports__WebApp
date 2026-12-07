"use client";

import { useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { useCart } from "@/shared/controllers/cart.controller";
import type { StorefrontProduct } from "@/shared/types/storefront";

const schema = z
  .object({
    quantities: z.array(
      z.number().int("Use whole quantities.").min(0).max(10000),
    ),
  })
  .refine((value) => value.quantities.some((quantity) => quantity > 0), {
    message: "Choose at least one variant quantity.",
    path: ["root"],
  });
type Values = z.infer<typeof schema>;

export function useLogic(product: StorefrontProduct) {
  const cart = useCart();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { quantities: product.variants.map(() => 0) },
  });
  const [message, setMessage] = useState("");
  const [added, setAdded] = useState(false);
  const pending = useRef(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    await form.handleSubmit(async (values) => {
      if (pending.current) return;
      setAdded(false);
      setMessage("");
      const selected = product.variants.flatMap((variant, index) =>
        values.quantities[index] > 0
          ? [{ variantId: variant.id, quantity: values.quantities[index] }]
          : [],
      );
      pending.current = true;
      try {
        await cart.add(selected);
        setAdded(true);
        setMessage("Your selected variants are in the cart.");
        form.reset();
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not add your selections. Please retry.",
        );
      } finally {
        pending.current = false;
      }
    })(event);
  };

  return {
    form,
    submit,
    message,
    added,
    ready: cart.ready,
    busy: cart.busy || form.formState.isSubmitting,
    notice: cart.notice,
  };
}
