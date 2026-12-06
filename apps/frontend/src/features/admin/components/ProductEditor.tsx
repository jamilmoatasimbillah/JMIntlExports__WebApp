"use client";

import { EnvironmentInput } from "@/features/admin/components/EnvironmentInput";

import { useState } from "react";

import Link from "next/link";

import { DataTable, type TableColumn } from "@/shared/ui/organisms/DataTable";
import type { AdminVariant } from "@/shared/types/admin";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { VariantEditor } from "@/features/admin/components/VariantEditor";
import {
  EditorHeader,
  EditorSection,
} from "@/features/admin/components/AdminEditorLayout";
import { SavedImageGallery } from "@/features/admin/components/SavedImageGallery";

import type { AdminProduct, Category } from "@/shared/types/admin";
import { safeImageUrl } from "@/shared/utils/storefront";
import { ProductPictureForm } from "@/features/admin/components/ProductPictureForm";
import { inputClass } from "@/shared/ui/atoms/Input";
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
          onClick={() => {
            logic.clearMessage();
            setEditing(variant.id);
          }}
          className="min-h-6 text-[#244b3f] underline disabled:opacity-40"
          aria-label={`Edit ${variant.title || "default variant"}`}
        >
          Edit
        </button>
      ),
    },
  ];

  const product = logic.snapshot.product;
  const gallery = (
    product.media?.length
      ? product.media
          .filter((item) => item.type === "image")
          .map((item) => ({ url: item.url, primary: item.is_thumbnail }))
      : product.thumbnail
        ? [{ url: product.thumbnail, primary: true }]
        : []
  )
    .filter((item) => safeImageUrl(item.url))
    .map((item) => ({
      id: item.url,
      url: safeImageUrl(item.url),
      primary: item.primary,
    }));

  return (
    <main className="min-w-0">
      <EditorHeader
        title={product.title}
        state={`${product.status} · ${product.type} product`}
        subtitle="Edit product information, compare variant stock and manage your image gallery."
        actions={
          <Button
            type="button"
            className="min-h-10 rounded-lg border border-stone-200 bg-white px-4 py-2 text-xs !text-stone-600 hover:bg-stone-100"
            disabled={logic.pending}
            onClick={logic.reload}
          >
            Reload current values
          </Button>
        }
      />
      {logic.message && (
        <p
          role="status"
          aria-live="polite"
          className="mb-5 rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600"
        >
          {logic.message}
        </p>
      )}
      {!editable && (
        <p
          role="alert"
          className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          This product type is shown for reference. Manage its details, prices
          and stock in Hostinger Store Manager.
        </p>
      )}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          {editable && (
            <form onSubmit={logic.submit} noValidate>
              <EditorSection
                id="product-details"
                title="Product details"
                description="Update the information customers see in your storefront."
                footer={
                  <>
                    <span className="text-xs text-stone-400">
                      Saves product details only
                    </span>
                    <div className="flex gap-4">
                      <button
                        type="button"
                        disabled={logic.pending}
                        onClick={() => {
                          logic.form.reset();
                          logic.setReplaceDescription(false);
                        }}
                        className="text-xs text-stone-500 underline"
                      >
                        Cancel changes
                      </button>
                      <Button
                        className="min-h-10 rounded-lg px-4 py-2 text-xs"
                        disabled={logic.pending}
                      >
                        {logic.pending ? "Saving…" : "Save details"}
                      </Button>
                    </div>
                  </>
                }
              >
                <fieldset disabled={logic.pending} className="space-y-5">
                  <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_10rem]">
                    <div>
                      <label
                        htmlFor="product-name"
                        className="text-xs font-medium text-stone-600"
                      >
                        Product name
                      </label>
                      <EnvironmentInput
                        id="product-name"
                        aria-invalid={!!logic.form.formState.errors.name}
                        aria-describedby={
                          logic.form.formState.errors.name
                            ? "product-name-error"
                            : undefined
                        }
                        {...logic.form.register("name")}
                      />
                      {logic.form.formState.errors.name && (
                        <p
                          id="product-name-error"
                          role="alert"
                          className="mt-2 text-xs text-red-800"
                        >
                          Enter a product name of 1–200 characters.
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor="product-status"
                        className="text-xs font-medium text-stone-600"
                      >
                        Visibility
                      </label>
                      <select
                        id="product-status"
                        className={inputClass}
                        {...logic.form.register("status")}
                      >
                        <option value="published">Published</option>
                        <option value="draft">Hostinger draft</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                  </div>
                  <div className="border-t border-stone-100 pt-5">
                    <h3 className="text-xs font-medium text-stone-600">
                      Description
                    </h3>
                    <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-stone-50 p-3 text-sm leading-6 text-stone-500">
                      {product.description || "No description available."}
                    </p>
                    <label className="mt-4 flex items-center gap-3 text-xs text-stone-600">
                      <input
                        type="checkbox"
                        checked={logic.replaceDescription}
                        onChange={(event) =>
                          logic.setReplaceDescription(event.target.checked)
                        }
                      />
                      Replace the current description
                    </label>
                    {logic.replaceDescription && (
                      <div className="mt-3">
                        <label
                          htmlFor="product-description"
                          className="text-xs text-stone-500"
                        >
                          New description
                        </label>
                        <textarea
                          id="product-description"
                          rows={6}
                          className={inputClass}
                          aria-invalid={
                            !!logic.form.formState.errors.description
                          }
                          {...logic.form.register("description")}
                        />
                        <p className="mt-2 text-xs text-stone-400">
                          Saving replaces the entire existing description.
                        </p>
                      </div>
                    )}
                  </div>
                </fieldset>
              </EditorSection>
            </form>
          )}
          {editable && (
            <section
              id="product-stock"
              className="min-w-0 scroll-mt-6 space-y-3"
            >
              <div>
                <h2 className="text-base font-semibold">Pricing & stock</h2>
                <p className="mt-1 text-xs leading-5 text-stone-500">
                  Compare every option. Edit one variant at a time. Physical
                  products require tracked, known stock to accept orders.
                </p>
              </div>
              <DataTable
                label="Variant prices and stock"
                columns={columns}
                rows={product.variants ?? []}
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
          {editable && (
            <EditorSection
              id="product-images"
              title="Product images"
              description="Review the saved gallery, then select and upload new images."
            >
              <SavedImageGallery images={gallery} />
              <ProductPictureForm
                upload={logic.uploadPicture}
                pending={logic.pending}
                savedCount={gallery.length}
              />
            </EditorSection>
          )}
        </div>
        <aside className="min-w-0 space-y-6">
          <EditorSection title="Product overview">
            <dl className="space-y-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-stone-400">Status</dt>
                <dd className="font-medium capitalize">{product.status}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-400">Type</dt>
                <dd className="capitalize">{product.type}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-400">Variants</dt>
                <dd>{product.variants?.length ?? "Unknown"}</dd>
              </div>
              <div className="border-t border-stone-100 pt-4">
                <dt className="text-stone-400">Product ID</dt>
                <dd className="mt-2 break-all font-mono text-[11px] text-stone-500">
                  {product.id}
                </dd>
              </div>
            </dl>
            <p className="mt-5 text-xs leading-5 text-stone-400">
              Publishing controls visibility. Tracked available stock determines
              whether physical products can be ordered.
            </p>
          </EditorSection>
          <form onSubmit={logic.saveCategories}>
            <EditorSection
              title="Storefront categories"
              description="Local assignments, saved separately from product details."
              footer={
                <>
                  <button
                    type="button"
                    disabled={logic.pending || categoryError}
                    onClick={() => logic.categoryForm.reset()}
                    className="text-xs text-stone-500 underline"
                  >
                    Cancel
                  </button>
                  <Button
                    className="min-h-10 rounded-lg px-3 py-2 text-xs"
                    disabled={logic.pending || categoryError}
                  >
                    Save categories
                  </Button>
                </>
              }
            >
              {categoryError && (
                <p role="alert" className="mb-3 text-xs text-red-800">
                  Categories could not be loaded. Reload this page before
                  assigning.
                </p>
              )}
              <fieldset
                disabled={logic.pending || categoryError}
                className="max-h-72 space-y-3 overflow-y-auto"
              >
                {categories.map((category) => (
                  <label
                    key={category.id}
                    className="flex items-start gap-3 text-sm text-stone-600"
                  >
                    <input
                      className="mt-1"
                      type="checkbox"
                      value={category.id}
                      {...logic.categoryForm.register("ids")}
                    />
                    {category.name}
                  </label>
                ))}
                {!categories.length && !categoryError && (
                  <p className="text-xs leading-5 text-stone-500">
                    No categories yet.{" "}
                    <Link
                      href="/admin/categories"
                      className="text-[#244b3f] underline"
                    >
                      Create a category
                    </Link>{" "}
                    to organize products.
                  </p>
                )}
              </fieldset>
            </EditorSection>
          </form>
          {editable && (
            <nav
              aria-label="Product sections"
              className="space-y-3 px-1 text-xs text-stone-500"
            >
              <a href="#product-details" className="block underline">
                Product details
              </a>
              <a href="#product-stock" className="block underline">
                Pricing & stock
              </a>
              <a href="#product-images" className="block underline">
                Product images
              </a>
            </nav>
          )}
        </aside>
      </div>
    </main>
  );
}
