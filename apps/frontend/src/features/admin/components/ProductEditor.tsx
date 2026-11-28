"use client";

import Link from "next/link";

import type {
  AdminProduct,
  AdminVariant,
  Category,
  VariantValues,
} from "@/shared/types/admin";
import { safeImageUrl } from "@/shared/utils/storefront";
import { ProductPictureForm } from "@/features/admin/components/ProductPictureForm";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import { useEditorLogic, useVariantLogic } from "@/features/admin/useLogic";

function VariantEditor({
  variant,
  pending,
  save,
}: {
  variant: AdminVariant;
  pending: boolean;
  save: (values: VariantValues) => Promise<void>;
}) {
  const { form, submit } = useVariantLogic(variant, save);

  return (
    <form
      onSubmit={submit}
      noValidate
      className="rounded-2xl border border-stone-200 bg-white p-6"
    >
      <h3 className="font-semibold">{variant.title || "Default variant"}</h3>
      <p className="mt-1 text-xs text-stone-500">
        SKU: {variant.sku || "Not assigned"}
      </p>
      <fieldset
        disabled={pending || form.formState.isSubmitting}
        className="mt-5 space-y-5"
      >
        {variant.prices.map((price, index) => (
          <div key={price.currency_code} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Regular price ({price.currency_code.toUpperCase()})
              <Input
                inputMode="decimal"
                {...form.register(`prices.${index}.amount`)}
              />
            </label>
            <label className="text-sm font-semibold">
              Sale price (optional)
              <Input
                inputMode="decimal"
                {...form.register(`prices.${index}.sale`)}
              />
            </label>
          </div>
        ))}
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" {...form.register("manageInventory")} />
          Track available stock
        </label>
        <label className="block text-sm font-semibold">
          Stock quantity
          <Input inputMode="numeric" {...form.register("inventoryQuantity")} />
        </label>
        <p className="text-xs text-stone-500">
          Untracked stock has no stock limit. A tracked quantity of zero means
          out of stock.
        </p>
        {Object.keys(form.formState.errors).length > 0 && (
          <p role="alert" className="text-sm text-red-800">
            Check prices and enter a nonnegative whole stock quantity.
          </p>
        )}
        <Button disabled={!variant.prices.length}>
          Save variant prices and stock
        </Button>
      </fieldset>
    </form>
  );
}

export function ProductEditor({
  initial,
  categories,
  categoryError,
}: {
  initial: { product: AdminProduct; revision: string };
  categories: Category[];
  categoryError: boolean;
}) {
  const logic = useEditorLogic(initial, categories);
  const editable = logic.snapshot.product.type === "physical";

  return (
    <main>
      <Link href="/admin/products" className="text-sm underline">
        ← Products
      </Link>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="max-w-3xl font-serif text-4xl">
          {logic.snapshot.product.title}
        </h1>
        <Button type="button" disabled={logic.pending} onClick={logic.reload}>
          Reload current values
        </Button>
      </div>
      <p
        role="status"
        className="my-5 rounded-xl bg-white p-4 text-sm"
        aria-live="polite"
      >
        {logic.message ||
          "Prices and stock are shared with your Hostinger store. Reload before editing if another operator has made changes."}
      </p>
      {!editable && (
        <p role="alert" className="mb-5 rounded-xl bg-amber-50 p-4 text-sm">
          This product type is listed for reference. Edit its details, prices,
          and stock in Hostinger Store Manager.
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {editable && (
          <form
            onSubmit={logic.submit}
            noValidate
            className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6"
          >
            <h2 className="font-serif text-2xl">Product details</h2>
            <fieldset disabled={logic.pending} className="space-y-5">
              <label className="block text-sm font-semibold">
                Name
                <Input {...logic.form.register("name")} />
              </label>
              <label className="block text-sm font-semibold">
                Status
                <select
                  className={inputClass}
                  {...logic.form.register("status")}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={logic.replaceDescription}
                  onChange={(event) =>
                    logic.setReplaceDescription(event.target.checked)
                  }
                />
                Replace existing description
              </label>
              <p className="text-xs leading-5 text-stone-500">
                Your current description will be kept. Select this option only
                to replace it completely.
              </p>
              {logic.replaceDescription && (
                <label className="block text-sm font-semibold">
                  New description
                  <textarea
                    rows={5}
                    className={inputClass}
                    {...logic.form.register("description")}
                  />
                </label>
              )}
              {Object.keys(logic.form.formState.errors).length > 0 && (
                <p role="alert" className="text-sm text-red-800">
                  Check the product name and description.
                </p>
              )}
              <Button>Save product details</Button>
            </fieldset>
          </form>
        )}

        <form
          onSubmit={logic.saveCategories}
          className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6"
        >
          <h2 className="font-serif text-2xl">Storefront categories</h2>
          <p className="text-sm text-stone-500">
            Assignments are saved separately from product details.
          </p>
          {categoryError && (
            <p role="alert" className="text-sm text-red-800">
              Categories could not be loaded. Reload the page before assigning.
            </p>
          )}
          <fieldset
            disabled={logic.pending || categoryError}
            className="space-y-4"
          >
            {categories.map((category) => (
              <label
                key={category.id}
                className="flex items-center gap-3 text-sm"
              >
                <input
                  type="checkbox"
                  value={category.id}
                  {...logic.categoryForm.register("ids")}
                />
                {category.name}
              </label>
            ))}
            {!categories.length && !categoryError && (
              <p className="text-sm">
                No categories yet.{" "}
                <Link href="/admin/categories" className="underline">
                  Create a category
                </Link>
                .
              </p>
            )}
            <Button>Save category assignments</Button>
          </fieldset>
        </form>
      </div>

      {editable && (
        <section className="mt-8 space-y-5" aria-label="Product pictures">
          <div className="flex flex-wrap gap-4">
            {(logic.snapshot.product.media?.length
              ? logic.snapshot.product.media
                  .filter((item) => item.type === "image")
                  .map((item) => ({
                    url: item.url,
                    primary: item.is_thumbnail,
                  }))
              : logic.snapshot.product.thumbnail
                ? [{ url: logic.snapshot.product.thumbnail, primary: true }]
                : []
            )
              .filter((item) => safeImageUrl(item.url))
              .map((item, index) => (
                <figure
                  key={`${item.url}-${index}`}
                  className="rounded-xl border border-stone-200 bg-white p-3"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={safeImageUrl(item.url)}
                    alt={`${logic.snapshot.product.title} picture ${index + 1}`}
                    className="h-36 w-36 rounded-lg object-contain"
                  />
                  {item.primary && (
                    <figcaption className="mt-2 text-xs text-stone-500">
                      Main picture
                    </figcaption>
                  )}
                </figure>
              ))}
          </div>
          <ProductPictureForm
            upload={logic.uploadPicture}
            pending={logic.pending}
          />
        </section>
      )}

      {editable && (
        <section className="mt-8" aria-labelledby="variants-title">
          <h2 id="variants-title" className="mb-5 font-serif text-3xl">
            Pricing & inventory
          </h2>
          {!logic.snapshot.product.variants?.length && (
            <p>No variants are available to edit.</p>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            {logic.snapshot.product.variants?.map((variant) => (
              <VariantEditor
                key={variant.id}
                variant={variant}
                pending={logic.pending}
                save={logic.saveVariant}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
