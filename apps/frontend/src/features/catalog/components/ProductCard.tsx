"use client";

import { useId } from "react";

import { Button } from "@/shared/ui/atoms/Button";
import type { StorefrontProduct } from "@/shared/types/storefront";
import { variantPriceRange } from "@/shared/utils/catalogue-price";
import { formatPrice, checkoutActionState } from "@/shared/utils/storefront";
import { ProductGallery } from "@/features/catalog/components/ProductGallery";
import { useLogic } from "@/features/catalog/useLogic";

interface ProductCardProps {
  product: StorefrontProduct;
  channelId: string;
  returnOrigin: string;
  currencyCode: string;
  checkoutEnabled: boolean;
  testMode: boolean;
}

export function ProductCard({
  product,
  channelId,
  returnOrigin,
  currencyCode,
  checkoutEnabled,
  testMode,
}: ProductCardProps) {
  const id = useId();
  const {
    form,
    variants,
    price,
    quantity,
    maxQuantity,
    available,
    availabilityText,
    retryAvailability,
    checkingCheckout,
    validQuantity,
    canRetry,
    error,
    checkout,
    busy,
  } = useLogic(product, channelId, returnOrigin, currencyCode);
  const quantityError = form.formState.errors.quantity?.message;
  const checkoutAction = checkoutActionState({
    selected: !!form.watch("variantId"),
    validQuantity,
    checking: checkingCheckout,
    available,
    checkoutEnabled,
    busy,
  });
  const range = variantPriceRange(product.variants, currencyCode);
  const onSale =
    price && price.sale_amount !== null && price.sale_amount < price.amount;

  return (
    <article className="grid overflow-hidden rounded-3xl border border-[#deded2] bg-white md:grid-cols-2">
      <ProductGallery product={product} onSale={onSale} />

      <div className="flex flex-col justify-center p-7 sm:p-12">
        <p className="text-xs font-semibold tracking-[0.15em] text-[#657363] uppercase">
          JM collection
        </p>
        <h3 className="mt-4 font-serif text-3xl leading-tight text-[#253e33] sm:text-4xl">
          {product.title}
        </h3>

        {product.subtitle && (
          <p className="mt-4 text-sm leading-7 text-stone-600">
            {product.subtitle}
          </p>
        )}

        <div className="mt-6 flex items-baseline gap-3" aria-live="polite">
          {!price && range && (
            <span className="text-2xl font-semibold text-[#244b3f]">
              {range}
            </span>
          )}
          {price ? (
            <>
              <span className="text-3xl font-semibold text-[#244b3f]">
                {formatPrice(price)}
              </span>
              {onSale && (
                <del className="text-base text-stone-500">
                  {formatPrice(price, price.amount)}
                </del>
              )}
              <span className="text-xs text-stone-500">per unit</span>
            </>
          ) : !range ? (
            <span className="text-sm text-stone-500">Price unavailable</span>
          ) : null}
        </div>

        <p className="mt-3 text-xs text-stone-500">
          Delivery and applicable taxes calculated at checkout. Payment does not
          guarantee stock or order confirmation.
        </p>
        <p role="status" className="mt-3 text-sm font-medium text-[#244b3f]">
          {availabilityText}
        </p>
        {canRetry && (
          <button
            type="button"
            onClick={retryAvailability}
            className="mt-2 self-start text-sm underline"
          >
            Check checkout again
          </button>
        )}

        <form onSubmit={checkout} className="mt-7" noValidate>
          <fieldset disabled={busy} className="space-y-5">
            <legend className="sr-only">
              Quick checkout for {product.title}
            </legend>

            {variants.length > 0 && (
              <div>
                <label
                  htmlFor={`${id}-variant`}
                  className="mb-2 block text-sm font-medium"
                >
                  Product option
                </label>
                <select
                  id={`${id}-variant`}
                  {...form.register("variantId")}
                  className="w-full rounded-xl border border-stone-300 bg-white p-3"
                >
                  <option value="">Choose a variant</option>
                  {variants.map((variant) => (
                    <option
                      key={variant.id}
                      value={variant.id}
                      disabled={!variant.is_available}
                    >
                      {variant.title}
                      {!variant.is_available ? " — unavailable" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label
                  htmlFor={`${id}-quantity`}
                  className="mb-2 block text-sm font-medium"
                >
                  Quantity
                </label>
                <input
                  id={`${id}-quantity`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxQuantity || 1}
                  step={1}
                  {...form.register("quantity", { valueAsNumber: true })}
                  aria-invalid={!!quantityError}
                  aria-describedby={
                    quantityError ? `${id}-quantity-error` : undefined
                  }
                  className="h-12 w-24 rounded-xl border border-stone-300 px-4 focus:outline-2 focus:outline-[#244b3f]"
                />
              </div>

              <Button
                type="submit"
                disabled={checkoutAction.disabled}
                className="flex-1"
              >
                {checkoutAction.label}
                <span aria-hidden="true">↗</span>
              </Button>
            </div>
          </fieldset>

          {quantityError && (
            <p
              id={`${id}-quantity-error`}
              role="alert"
              className="mt-3 text-sm text-red-800"
            >
              {quantityError}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm leading-6 text-red-800">
              {error}
            </p>
          )}
          {price &&
            Number.isInteger(quantity) &&
            quantity > 0 &&
            quantity <= maxQuantity && (
              <p className="mt-4 text-sm text-stone-600">
                Item subtotal:{" "}
                <strong className="text-[#244b3f]">
                  {formatPrice(
                    price,
                    (price.sale_amount ?? price.amount) * quantity,
                  )}
                </strong>
              </p>
            )}

          <p className="mt-4 text-xs leading-5 text-stone-500">
            {testMode
              ? "Test checkout is enabled. Live payments are not available yet."
              : "Pay through Hostinger. Your order is subject to admin confirmation of stock and delivery after payment."}
          </p>
        </form>
      </div>
    </article>
  );
}
