"use client";

import Link from "next/link";

import { ProductGallery } from "@/shared/components/storefront/ProductGallery";
import { Button } from "@/shared/ui/atoms/Button";
import type { StorefrontProduct } from "@/shared/types/storefront";
import { formatPrice } from "@/shared/utils/storefront";
import { variantPriceRange } from "@/shared/utils/catalogue-price";
import { useLogic } from "@/features/product-details/useLogic";

export function ProductDetails({ product }: { product: StorefrontProduct }) {
  const logic = useLogic(product);
  const currency = product.variants[0]?.prices[0]?.currency_code ?? "";

  return (
    <div className="mt-8 grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
      <div className="overflow-hidden rounded-3xl">
        <ProductGallery product={product} />
      </div>

      <div className="min-w-0">
        <p className="text-xs tracking-[0.15em] text-[#687b58] uppercase">
          JM International Exports
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">
          {product.title}
        </h1>
        <p className="mt-5 text-2xl font-semibold">
          {variantPriceRange(product.variants, currency) ?? "Price unavailable"}
        </p>
        {product.subtitle && (
          <p className="mt-5 whitespace-pre-line text-sm leading-7 text-stone-600">
            {product.subtitle}
          </p>
        )}

        <form onSubmit={logic.submit} noValidate className="mt-8">
          <fieldset disabled={logic.busy || !logic.ready}>
            <legend className="text-lg font-semibold">
              Choose your variants
            </legend>
            <p className="mt-2 mb-4 text-sm leading-6 text-stone-600">
              Enter a quantity for each option you want. Each variant becomes a
              separate cart item.
            </p>
            <div className="divide-y divide-[#deded2] border-y border-[#deded2]">
              {product.variants.map((variant, index) => {
                const price = variant.prices.find(
                  (value) => value.currency_code === currency,
                );
                const error =
                  logic.form.formState.errors.quantities?.[index]?.message;

                return (
                  <div
                    key={variant.id}
                    className="grid grid-cols-[1fr_5rem] items-center gap-4 py-4"
                  >
                    <div>
                      <label
                        htmlFor={`quantity-${variant.id}`}
                        className="font-medium"
                      >
                        {variant.title}
                      </label>
                      <p className="mt-1 text-sm">
                        {price ? formatPrice(price) : "Price unavailable"}{" "}
                        <span className="text-xs text-stone-500">per unit</span>
                      </p>
                      <p className="mt-1 text-xs text-stone-500">
                        {variant.is_available
                          ? "Checked when added to cart"
                          : "Currently unavailable"}
                      </p>
                    </div>
                    <input
                      id={`quantity-${variant.id}`}
                      aria-label={`${variant.title} quantity`}
                      aria-invalid={!!error}
                      aria-describedby={
                        error ? `error-${variant.id}` : undefined
                      }
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={variant.max_order_quantity ?? 10000}
                      step={1}
                      disabled={!variant.is_available || !price}
                      {...logic.form.register(`quantities.${index}`, {
                        valueAsNumber: true,
                      })}
                      className="min-h-12 w-full rounded-lg border border-stone-300 bg-white px-3 disabled:bg-stone-100"
                    />
                    {error && (
                      <p
                        id={`error-${variant.id}`}
                        role="alert"
                        className="col-span-2 text-sm text-red-800"
                      >
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            {product.variants.length === 0 && (
              <p className="py-4 text-sm">
                No variants are currently available.
              </p>
            )}
            <Button
              type="submit"
              disabled={
                !product.variants.some((variant) => variant.is_available)
              }
              className="mt-5 w-full"
            >
              {logic.busy
                ? "Checking & adding…"
                : !logic.ready
                  ? "Loading your cart…"
                  : "Add selected variants to cart"}
            </Button>
          </fieldset>
          {logic.form.formState.errors.root && (
            <p role="alert" className="mt-3 text-sm text-red-800">
              {logic.form.formState.errors.root.message}
            </p>
          )}
          {logic.message && (
            <div
              role={logic.added ? "status" : "alert"}
              className={`mt-4 rounded-xl p-4 text-sm ${logic.added ? "bg-[#e8eee2]" : "bg-red-50 text-red-800"}`}
            >
              {logic.message}{" "}
              {logic.added && (
                <Link href="/cart" className="font-semibold underline">
                  View cart →
                </Link>
              )}
            </div>
          )}
          {logic.notice && (
            <p role="status" className="mt-3 text-xs text-stone-600">
              {logic.notice}
            </p>
          )}
        </form>

        <p className="mt-6 text-xs leading-6 text-stone-500">
          Adding items does not reserve stock. Delivery and applicable taxes are
          calculated at checkout. Payment does not guarantee stock or order
          confirmation; paid orders remain subject to admin confirmation of
          stock and delivery.
        </p>
      </div>
    </div>
  );
}
