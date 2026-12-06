"use client";

import { EnvironmentInput } from "@/features/admin/components/EnvironmentInput";

import { useState } from "react";

import type {
  CatalogueProduct,
  CatalogueVariant,
} from "@/shared/types/catalogue";
import type { Category } from "@/shared/types/admin";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import { DataTable } from "@/shared/ui/organisms/DataTable";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import {
  EditorHeader,
  EditorSection,
} from "@/features/admin/components/AdminEditorLayout";
import { SavedImageGallery } from "@/features/admin/components/SavedImageGallery";
import { ProductPictureForm } from "@/features/admin/components/ProductPictureForm";
import { CatalogueSyncStatus } from "@/features/admin/components/CatalogueSyncStatus";
import { LocalSkuEditor } from "@/features/admin/components/LocalSkuEditor";
import { useLocalCatalogue } from "@/features/admin/catalogue-useLogic";

export function LocalCatalogueEditor({
  initial,
  newId,
  categories,
  categoryError = false,
}: {
  initial: CatalogueProduct | null;
  newId: string;
  categories: Category[];
  categoryError?: boolean;
}) {
  const logic = useLocalCatalogue(initial, newId);
  const [editing, setEditing] = useState<string | null>(null);
  const product = logic.product;
  const activeSku =
    product?.variants.find((variant) => variant.id === editing) ?? null;
  const numericError = logic.form.formState.errors;
  const images =
    product?.images.map((image) => ({
      id: image.id,
      url: image.url,
      primary: image.is_primary,
      state:
        product.status === "published"
          ? "Published in catalogue"
          : "Saved privately",
    })) ?? [];

  return (
    <main className="min-w-0">
      <EditorHeader
        title={product?.name ?? "New catalogue product"}
        state={
          product
            ? `${product.status} · local catalogue`
            : "Private local draft"
        }
        subtitle="Manage shared details and images through your Hostinger product anchor, with separate physical products for packaged variants."
        actions={
          product && (
            <Button
              type="button"
              onClick={logic.reload}
              disabled={logic.pending}
              className="min-h-10 rounded-lg px-4 py-2 text-xs"
            >
              Reload
            </Button>
          )
        }
      />
      {logic.message && (
        <p
          role="status"
          aria-live="polite"
          className="mb-5 rounded-lg border border-stone-200 bg-white p-4 text-sm leading-6 text-stone-600"
        >
          {logic.message}
        </p>
      )}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          <form onSubmit={logic.save} noValidate>
            <EditorSection
              title="Catalogue details"
              description="Maintain your product listing independently of its checkout SKUs."
              footer={
                <>
                  <span className="text-xs text-stone-400">
                    {product
                      ? "Changes are saved here before Hostinger synchronization."
                      : "Save the product first, then add variants and images."}
                  </span>
                  <Button
                    className="min-h-10 rounded-lg px-4 py-2 text-xs"
                    disabled={logic.pending}
                  >
                    {logic.pending
                      ? "Saving…"
                      : product
                        ? "Save details"
                        : "Create local draft"}
                  </Button>
                </>
              }
            >
              <fieldset disabled={logic.pending} className="space-y-5">
                <label className="block text-xs font-medium text-stone-600">
                  Product name
                  <EnvironmentInput
                    {...logic.form.register("name")}
                    aria-invalid={!!numericError.name}
                  />
                </label>
                <label className="block text-xs font-medium text-stone-600">
                  Description
                  <textarea
                    rows={5}
                    className={inputClass}
                    {...logic.form.register("description")}
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-medium text-stone-600">
                    Currency code
                    <Input
                      maxLength={3}
                      readOnly={!!product?.variants.length}
                      {...logic.form.register("currency")}
                    />
                    <span className="mt-2 block text-[11px] font-normal text-stone-400">
                      Use the Hostinger checkout currency. Fixed after adding
                      SKUs.
                    </span>
                  </label>
                  <label className="text-xs font-medium text-stone-600">
                    Catalogue visibility
                    <select
                      className={inputClass}
                      {...logic.form.register("status")}
                    >
                      <option value="draft">Private draft</option>
                      {product && (
                        <>
                          <option value="published">Published</option>
                          <option value="archived">Archived</option>
                        </>
                      )}
                    </select>
                  </label>
                </div>
                {Object.keys(numericError).length > 0 && (
                  <p role="alert" className="text-xs text-red-800">
                    Enter a name, supported three-letter currency and valid
                    description.
                  </p>
                )}
              </fieldset>
            </EditorSection>
          </form>
          {product && (
            <>
              <section className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">
                      Variants & inventory
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-stone-500">
                      Each packaged option has its own SKU, movement history and
                      automatically created Hostinger physical product.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => setEditing("new")}
                    disabled={logic.pending}
                    className="min-h-10 rounded-lg px-4 py-2 text-xs"
                  >
                    Add variant
                  </Button>
                </div>
                <DataTable<CatalogueVariant>
                  label="Local variants and inventory"
                  rows={product.variants}
                  rowId={(row) => row.id}
                  empty="Add the first packaged variant, such as 200g or 1kg."
                  columns={[
                    {
                      id: "sku",
                      label: "Variant / SKU",
                      render: (row) => (
                        <div className="min-w-32">
                          <p className="font-medium">{row.label}</p>
                          <p className="mt-1 text-xs text-stone-400">
                            {row.sku}
                            {!row.active ? " · inactive" : ""}
                          </p>
                        </div>
                      ),
                    },
                    {
                      id: "price",
                      label: `Price · ${product.currency}`,
                      numeric: true,
                      render: (row) =>
                        displayUnits(row.price_minor, product.currency),
                    },
                    {
                      id: "stock",
                      label: "Local stock",
                      numeric: true,
                      render: (row) => row.on_hand,
                    },
                    {
                      id: "remote",
                      label: "Hostinger stock",
                      numeric: true,
                      render: (row) =>
                        row.remote_quantity ??
                        (row.created_product_id
                          ? "Setup incomplete"
                          : "Awaiting setup"),
                    },
                    {
                      id: "sync",
                      label: "Synchronization",
                      render: (row) => (
                        <div className="min-w-28 text-xs">
                          <span className="capitalize">
                            {row.order_review
                              ? "Order review required"
                              : !row.checkout_reference_id &&
                                  row.created_product_id
                                ? "Created; setup incomplete"
                                : row.sync_state === "unlinked"
                                  ? "Setup pending"
                                  : row.sync_state}
                          </span>
                          {row.checked_at && (
                            <p className="mt-1 text-[10px] text-stone-400">
                              Checked{" "}
                              {new Date(row.checked_at).toLocaleString(
                                "en-IN",
                                { timeZone: "Asia/Kolkata" },
                              )}{" "}
                              IST
                            </p>
                          )}
                        </div>
                      ),
                    },
                    {
                      id: "action",
                      label: "Action",
                      render: (row) => (
                        <button
                          type="button"
                          onClick={() => setEditing(row.id)}
                          disabled={logic.pending}
                          className="min-h-7 text-xs text-[#244b3f] underline"
                          aria-label={`Manage SKU ${row.sku}`}
                        >
                          Manage
                        </button>
                      ),
                    },
                  ]}
                />
              </section>
              <EditorSection
                title="Catalogue images"
                description="The default anchor receives all images. Each variant receives only the main image. Replacing existing variant images requires cleanup in Hostinger Store Manager before synchronization."
              >
                <SavedImageGallery
                  images={images}
                  pending={logic.pending}
                  makeMain={(id) => logic.manageImage(id, "main")}
                  remove={(id) => logic.manageImage(id, "remove")}
                />
                <ProductPictureForm
                  upload={logic.upload}
                  pending={logic.pending}
                  savedCount={images.length}
                  catalogueStatus={product.status}
                />
              </EditorSection>
            </>
          )}
        </div>
        <aside className="min-w-0 space-y-6">
          <EditorSection title="Catalogue overview">
            <p className="text-xs leading-6 text-stone-500">
              Product details, images, categories, SKUs and inventory movements
              live in MySQL. Each SKU links to a physical Hostinger product
              used at checkout. Customers can pay before stock is confirmed; use
              Orders to record admin confirmation.
            </p>
            {product && (
              <CatalogueSyncStatus
                product={product}
                variantCount={product.variants.length}
                pending={logic.pending}
                continueSync={() => void logic.continueSync()}
              />
            )}
          </EditorSection>
          {product && (
            <form onSubmit={logic.saveCategories}>
              <EditorSection
                title="Categories"
                description="Local storefront groupings."
                footer={
                  <Button
                    className="min-h-10 w-full rounded-lg px-4 py-2 text-xs"
                    disabled={logic.pending || categoryError}
                  >
                    Save categories
                  </Button>
                }
              >
                <fieldset
                  disabled={logic.pending || categoryError}
                  className="max-h-64 space-y-3 overflow-y-auto"
                >
                  {categoryError ? (
                    <p role="alert" className="text-xs text-red-800">
                      Categories could not load. Reload before assigning.
                    </p>
                  ) : categories.length ? (
                    categories.map((category) => (
                      <label
                        key={category.id}
                        className="flex items-start gap-3 text-xs text-stone-600"
                      >
                        <input
                          type="checkbox"
                          value={category.id}
                          {...logic.categories.register("ids")}
                        />
                        {category.name}
                      </label>
                    ))
                  ) : (
                    <p className="text-xs text-stone-400">
                      Create categories in the Categories page.
                    </p>
                  )}
                </fieldset>
              </EditorSection>
            </form>
          )}
          {product && (
            <EditorSection
              title="Order reconciliation"
              description="Reads verified Hostinger orders; does not place, cancel or refund orders."
            >
              <p className="mb-4 text-xs leading-5 text-stone-500">
                Captured sales post once to inventory. Pending orders, refunds
                and stock differences are held for review.
              </p>
              <Button
                type="button"
                onClick={logic.reconcile}
                disabled={logic.pending}
                className="min-h-10 w-full rounded-lg px-4 py-2 text-xs"
              >
                Reconcile orders & reload
              </Button>
            </EditorSection>
          )}
        </aside>
      </div>
      {editing && (
        <LocalSkuEditor
          key={editing}
          variant={activeSku}
          currency={product?.currency ?? "INR"}
          logic={logic}
          close={() => setEditing(null)}
        />
      )}
    </main>
  );
}
