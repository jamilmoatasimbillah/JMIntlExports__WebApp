"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { ProductImage } from "@/shared/components/storefront/ProductImage";
import { Button } from "@/shared/ui/atoms/Button";
import type { CartLine } from "@/shared/types/cart";
import { formatPrice } from "@/shared/utils/storefront";
import { useLogic } from "@/features/cart/useLogic";

const quantitySchema = z.object({
  quantity: z
    .number()
    .int()
    .min(1, "Choose at least one.")
    .max(10000, "Choose 10,000 or fewer."),
});

function CartRow({
  line,
  update,
  disabled,
}: {
  line: CartLine;
  update: (id: string, quantity: number) => void;
  disabled: boolean;
}) {
  const form = useForm({
    resolver: zodResolver(quantitySchema),
    defaultValues: { quantity: line.quantity },
  });
  const error = form.formState.errors.quantity?.message;

  return (
    <article className="grid min-w-0 grid-cols-[4rem_1fr] gap-4 border-b border-[#deded2] py-6 sm:grid-cols-[6rem_1fr]">
      <ProductImage
        product={{ title: line.title, thumbnail: line.image }}
        className="aspect-square w-full rounded-xl bg-[#eeeee5] object-contain"
      />
      <div className="min-w-0">
        <h2 className="font-serif text-xl">
          {line.productId ? (
            <Link
              href={`/products/${line.productId}`}
              className="hover:underline"
            >
              {line.title}
            </Link>
          ) : (
            line.title
          )}
        </h2>
        <p className="mt-1 text-sm text-stone-600">{line.variantTitle}</p>
        <p
          className={`mt-2 text-xs ${line.available ? "text-stone-500" : "text-red-800"}`}
        >
          {line.message}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <form
            onSubmit={form.handleSubmit(({ quantity }) =>
              update(line.variantId, quantity),
            )}
            noValidate
          >
            <fieldset
              disabled={disabled}
              className="flex flex-wrap items-center gap-2"
            >
              <label htmlFor={`cart-${line.variantId}`} className="sr-only">
                Quantity for {line.title}, {line.variantTitle}
              </label>
              <input
                id={`cart-${line.variantId}`}
                type="number"
                min={1}
                max={10000}
                step={1}
                inputMode="numeric"
                {...form.register("quantity", { valueAsNumber: true })}
                aria-invalid={!!error}
                aria-describedby={error ? `error-${line.variantId}` : undefined}
                className="h-11 w-20 rounded-lg border border-stone-300 bg-white px-3"
              />
              <button
                type="submit"
                className="min-h-11 px-2 text-xs font-semibold underline"
              >
                Update
              </button>
              <button
                type="button"
                onClick={() => update(line.variantId, 0)}
                className="min-h-11 px-2 text-xs text-stone-600 underline"
                aria-label={`Remove ${line.title}, ${line.variantTitle}`}
              >
                Remove
              </button>
            </fieldset>
            {error && (
              <p
                id={`error-${line.variantId}`}
                role="alert"
                className="mt-1 text-xs text-red-800"
              >
                {error}
              </p>
            )}
          </form>
          <div className="text-right">
            <p className="font-semibold">
              {line.price
                ? formatPrice(
                    line.price,
                    (line.price.sale_amount ?? line.price.amount) *
                      line.quantity,
                  )
                : "Price unavailable"}
            </p>
            {line.price && (
              <p className="mt-1 text-xs text-stone-500">
                {formatPrice(line.price)} per unit
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function Cart() {
  const logic = useLogic();
  const lines = logic.review?.lines ?? [];
  const currencies = new Set(
    lines.flatMap((line) =>
      line.price ? [line.price.currency_code.toUpperCase()] : [],
    ),
  );
  const price = lines.find((line) => line.price)?.price;
  const subtotal = lines.reduce(
    (sum, line) =>
      sum +
      (line.price
        ? (line.price.sale_amount ?? line.price.amount) * line.quantity
        : 0),
    0,
  );

  return (
    <section
      className="mx-auto max-w-6xl px-6 py-12 sm:px-12"
      aria-labelledby="cart-title"
    >
      <Link
        href="/#products"
        className="text-sm text-stone-600 underline underline-offset-4"
      >
        ← Continue shopping
      </Link>
      <h1 id="cart-title" className="mt-6 font-serif text-4xl sm:text-5xl">
        Your cart
      </h1>
      <p className="mt-3 text-sm leading-6 text-stone-600">
        A little of this, a little of that. Review your variants and quantities
        before checkout.
      </p>
      {logic.notice && (
        <p role="status" className="mt-4 text-sm">
          {logic.notice}
        </p>
      )}

      {!logic.ready || logic.loading ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-8 animate-pulse rounded-2xl border border-[#deded2] bg-white p-10"
        >
          {!logic.ready
            ? "Restoring your cart…"
            : "Loading current product details and prices…"}
        </div>
      ) : !logic.items.length ? (
        <div className="mt-8 rounded-2xl border border-[#deded2] bg-white p-10 text-center">
          <h2 className="font-serif text-2xl">Your next order starts here.</h2>
          <p className="mt-3 text-sm text-stone-600">
            Explore a product and choose the variants you would like to add.
          </p>
          <Link
            href="/#products"
            className="mt-6 inline-block rounded-full bg-[#244b3f] px-6 py-3 text-sm text-white"
          >
            Browse the collection
          </Link>
        </div>
      ) : logic.loadError ? (
        <div
          role="alert"
          className="mt-8 rounded-2xl border border-red-200 bg-white p-8"
        >
          <p>
            We couldn’t load current cart details. Your selections are saved.
          </p>
          <button onClick={logic.refresh} className="mt-4 min-h-11 underline">
            Try again
          </button>
        </div>
      ) : (
        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[1fr_20rem]">
          <div>
            {lines.map((line) => (
              <CartRow
                key={`${line.variantId}-${line.quantity}`}
                line={line}
                update={logic.update}
                disabled={logic.checkingOut || logic.busy}
              />
            ))}
            <button
              type="button"
              onClick={logic.refresh}
              disabled={logic.checkingOut}
              className="mt-4 min-h-11 text-sm underline"
            >
              Refresh cart details
            </button>
          </div>
          <aside
            aria-label="Order summary"
            className="rounded-2xl border border-[#deded2] bg-white p-6 lg:sticky lg:top-6"
          >
            <h2 className="font-serif text-2xl">Order summary</h2>
            <p className="mt-5 flex justify-between gap-3 text-sm">
              <span>Subtotal</span>
              <strong>
                {price && currencies.size === 1
                  ? formatPrice(price, subtotal)
                  : "Multiple currencies"}
              </strong>
            </p>
            <p className="mt-4 text-xs leading-6 text-stone-500">
              Delivery and applicable taxes are calculated at hosted checkout.
              Adding to your cart does not reserve stock.
            </p>
            <Button
              onClick={logic.checkout}
              disabled={!logic.review?.canCheckout || logic.checkingOut}
              className="mt-5 w-full"
            >
              {logic.checkingOut
                ? "Checking cart & opening checkout…"
                : logic.uncertain
                  ? "Retry same checkout"
                  : "Proceed to checkout"}
            </Button>
            {!logic.review?.canCheckout && (
              <p className="mt-3 text-sm text-red-800">
                Review unavailable items and keep products in one currency
                before proceeding.
              </p>
            )}
            <p className="mt-4 text-xs leading-6 text-stone-500">
              Paid orders remain subject to admin confirmation of stock and
              delivery. Your cart is kept when you return from checkout.
            </p>
          </aside>
        </div>
      )}
      {logic.error && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-950"
        >
          {logic.error}
        </p>
      )}
    </section>
  );
}
