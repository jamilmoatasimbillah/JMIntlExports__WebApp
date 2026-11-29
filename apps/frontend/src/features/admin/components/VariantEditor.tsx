"use client";

import { useEffect, useRef } from "react";

import type { AdminVariant, VariantValues } from "@/shared/types/admin";
import { Input } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { useVariantLogic } from "@/features/admin/useLogic";

export function VariantEditor({
  variant,
  pending,
  save,
  close,
  message,
}: {
  variant: AdminVariant;
  pending: boolean;
  save: (values: VariantValues) => Promise<boolean>;
  close: () => void;
  message: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { form, submit } = useVariantLogic(variant, async (values) => {
    if (await save(values)) {
      dialog.current?.close();
      close();
    }
  });
  useUnsavedChanges(form.formState.isDirty);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const cancel = () => {
    if (
      pending ||
      (form.formState.isDirty &&
        !window.confirm("Discard unsaved variant changes?"))
    )
      return;
    dialog.current?.close();
    close();
  };
  const quantityError = form.formState.errors.inventoryQuantity?.message;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="variant-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
      className="m-auto max-h-[90vh] w-[min(92vw,38rem)] overflow-y-auto rounded-xl border border-stone-200 bg-white p-6 backdrop:bg-black/30"
    >
      <form onSubmit={submit} noValidate>
        <h2 id="variant-editor-title" className="text-xl font-semibold">
          Edit {variant.title || "default variant"}
        </h2>
        <p className="mt-2 text-xs text-stone-500">
          SKU: {variant.sku || "Not assigned"}
        </p>
        {message && (
          <p role="status" className="mt-4 text-sm text-red-800">
            {message}
          </p>
        )}
        <fieldset
          disabled={pending || form.formState.isSubmitting}
          className="mt-6 space-y-5"
        >
          {variant.prices.map((price, index) => (
            <div
              key={price.currency_code}
              className="grid gap-4 sm:grid-cols-2"
            >
              <label className="text-sm font-medium">
                Regular price ({price.currency_code.toUpperCase()})
                <Input
                  inputMode="decimal"
                  aria-label={`Regular price (${price.currency_code.toUpperCase()})`}
                  aria-invalid={!!form.formState.errors.prices?.[index]?.amount}
                  aria-describedby={
                    form.formState.errors.prices?.[index]?.amount
                      ? `variant-amount-${index}-error`
                      : undefined
                  }
                  {...form.register(`prices.${index}.amount`)}
                />
                {form.formState.errors.prices?.[index]?.amount && (
                  <span
                    id={`variant-amount-${index}-error`}
                    role="alert"
                    className="mt-1 block text-xs text-red-800"
                  >
                    Enter a valid regular price.
                  </span>
                )}
              </label>
              <label className="text-sm font-medium">
                Sale price (optional)
                <Input
                  inputMode="decimal"
                  aria-label={`Sale price (${price.currency_code.toUpperCase()}, optional)`}
                  aria-invalid={!!form.formState.errors.prices?.[index]?.sale}
                  aria-describedby={
                    form.formState.errors.prices?.[index]?.sale
                      ? `variant-sale-${index}-error`
                      : undefined
                  }
                  {...form.register(`prices.${index}.sale`)}
                />
                {form.formState.errors.prices?.[index]?.sale && (
                  <span
                    id={`variant-sale-${index}-error`}
                    role="alert"
                    className="mt-1 block text-xs text-red-800"
                  >
                    Enter a valid sale price.
                  </span>
                )}
              </label>
            </div>
          ))}
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" {...form.register("manageInventory")} />
            Track available stock
          </label>
          <div>
            <label htmlFor="variant-quantity" className="text-sm font-medium">
              Stock quantity
            </label>
            <Input
              id="variant-quantity"
              inputMode="numeric"
              aria-invalid={!!quantityError}
              aria-describedby={
                quantityError
                  ? "variant-quantity-error variant-stock-help"
                  : "variant-stock-help"
              }
              {...form.register("inventoryQuantity")}
            />
            {quantityError && (
              <p
                id="variant-quantity-error"
                role="alert"
                className="mt-1 text-xs text-red-800"
              >
                {quantityError}
              </p>
            )}
          </div>
          <p
            id="variant-stock-help"
            className="text-xs leading-5 text-stone-500"
          >
            Enter the actual nonnegative whole quantity. Zero means out of
            stock. Unknown or untracked physical stock blocks ordering from this
            application.
          </p>
          <div className="flex flex-wrap gap-4">
            <Button className="rounded-lg">
              {pending ? "Saving…" : "Save variant"}
            </Button>
            <button
              type="button"
              onClick={cancel}
              className="text-sm underline"
            >
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
