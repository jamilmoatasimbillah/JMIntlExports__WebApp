"use client";

import { useState } from "react";

import Link from "next/link";

import { DataTable, type TableColumn } from "@/shared/ui/organisms/DataTable";
import type { AdminVariant } from "@/shared/types/admin";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { VariantEditor } from "@/features/admin/components/VariantEditor";
import { AdminBackLink } from "@/features/admin/components/AdminBackLink";

import type { AdminProduct, Category } from "@/shared/types/admin";
import { safeImageUrl } from "@/shared/utils/storefront";
import { ProductPictureForm } from "@/features/admin/components/ProductPictureForm";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import { useEditorLogic } from "@/features/admin/useLogic";

export function ProductEditor({
  initial,
  categories,
  categoryError,
}: {
  initial: {
    product: AdminProduct;
    revision: string;
    stock?: {
      variantId: string;
      quantity: number | null;
      checkedAt: string | null;
      stale: boolean;
    }[];
  };
  categories: Category[];
  categoryError: boolean;
}) {
  const logic = useEditorLogic(initial, categories);
  const editable = logic.snapshot.product.type === "physical";
  const [editing, setEditing] = useState<string | null>(null);
  const activeVariant = logic.snapshot.product.variants?.find(
    (item) => item.id === editing,
  );
  const columns: TableColumn<AdminVariant>[] = [
    {
      id: "identity",
      label: "Variant / SKU",
      render: (variant) => (
        <div className="min-w-36">
          <p className="font-medium">{variant.title || "Default variant"}</p>
          <p className="mt-1 text-xs text-stone-500">
            SKU: {variant.sku || "Not assigned"}
          </p>
        </div>
      ),
    },
    {
      id: "price",
      label: "Regular price",
      numeric: true,
      render: (variant) =>
        variant.prices.length
          ? variant.prices.map((price) => (
              <p key={price.currency_code} className="whitespace-nowrap">
                {price.currency_code.toUpperCase()}{" "}
                {displayUnits(price.amount, price.currency_code)}
              </p>
            ))
          : "Unavailable",
    },
    {
      id: "sale",
      label: "Sale price",
      numeric: true,
      render: (variant) =>
        variant.prices.map((price) => (
          <p key={price.currency_code} className="whitespace-nowrap">
            {price.currency_code.toUpperCase()}{" "}
            {price.sale_amount === null
              ? "—"
              : displayUnits(price.sale_amount, price.currency_code)}
          </p>
        )),
    },
    {
      id: "tracking",
      label: "Tracking",
      render: (variant) =>
        variant.manage_inventory ? "Yes" : "No · ordering blocked",
    },
    {
      id: "quantity",
      label: "Quantity",
      numeric: true,
      render: (variant) =>
        variant.inventory_quantity === null
          ? "Unknown"
          : variant.inventory_quantity < 0
            ? "Needs review"
            : variant.inventory_quantity,
    },
    {
      id: "checked",
      label: "Last availability check",
      render: (variant) => {
        const stock = logic.snapshot.stock?.find(
          (item) => item.variantId === variant.id,
        );
        return (
          <span className="block min-w-36 text-xs text-stone-500">
            {stock?.checkedAt
              ? `${new Date(stock.checkedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST${stock.stale ? " · stale" : ""}`
              : "Not checked"}
          </span>
        );
      },
    },
    {
      id: "action",
      label: "Action",
      render: (variant) => (
        <button
          type="button"
          disabled={logic.pending || !variant.prices.length}
          onClick={() => setEditing(variant.id)}
          className="min-h-6 text-[#244b3f] underline disabled:opacity-40"
          aria-label={`Edit ${variant.title || "default variant"}`}
        >
          Edit
        </button>
      ),
    },
  ];

  return (
    <main>
      <AdminBackLink />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight">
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
            className="space-y-5 rounded-xl border border-stone-200 bg-white p-6"
          >
            <h2 className="text-lg font-semibold">Product details</h2>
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
              <button
                type="button"
                onClick={() => {
                  logic.form.reset();
                  logic.setReplaceDescription(false);
                }}
                className="ml-4 min-h-8 text-sm underline"
              >
                Cancel changes
              </button>
            </fieldset>
          </form>
        )}

        <form
          onSubmit={logic.saveCategories}
          className="space-y-5 rounded-xl border border-stone-200 bg-white p-6"
        >
          <h2 className="text-lg font-semibold">Storefront categories</h2>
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
            <button
              type="button"
              onClick={() => logic.categoryForm.reset()}
              className="ml-4 min-h-8 text-sm underline"
            >
              Cancel changes
            </button>
          </fieldset>
        </form>
      </div>

      {editable && (
        <section className="mt-8 space-y-5" aria-label="Product pictures">
          <h2 className="text-xl font-semibold">Pictures</h2>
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
          <h2 id="variants-title" className="mb-5 text-xl font-semibold">
            Pricing & inventory
          </h2>
          {!logic.snapshot.product.variants?.length && (
            <p>No variants are available to edit.</p>
          )}
          <p className="mb-4 text-sm text-stone-500">
            Compare all options here. Physical products require tracked, known
            stock to accept orders. Edit one variant at a time.
          </p>
          <DataTable
            label="Variant prices and stock"
            columns={columns}
            rows={logic.snapshot.product.variants ?? []}
            rowId={(row) => row.id}
            empty="No variants available to edit."
          />
          {activeVariant && (
            <VariantEditor
              variant={activeVariant}
              pending={logic.pending}
              message={logic.message}
              save={logic.saveVariant}
              close={() => setEditing(null)}
            />
          )}
        </section>
      )}
    </main>
  );
}
