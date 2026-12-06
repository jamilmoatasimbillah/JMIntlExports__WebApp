"use client";

import { EnvironmentInput } from "@/features/admin/components/EnvironmentInput";

import Link from "next/link";

import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import {
  EditorHeader,
  EditorSection,
} from "@/features/admin/components/AdminEditorLayout";
import { ImageSelection } from "@/features/admin/components/ImageSelection";
import { useCreateLogic } from "@/features/admin/useLogic";

export function CreateProduct({
  requestId,
  currency,
}: {
  requestId: string;
  currency: string;
}) {
  const { form, submit, message, createdId, previews, choose, clear } =
    useCreateLogic(requestId);
  const busy = form.formState.isSubmitting;
  const errors = form.formState.errors;

  return (
    <main className="min-w-0">
      <EditorHeader
        title="New product"
        state="Private draft"
        subtitle="Start with the essentials. Save your draft, review its images, then publish when you are ready."
      />
      <form onSubmit={submit} noValidate>
        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <fieldset
            disabled={busy || !!createdId}
            className="min-w-0 space-y-6"
          >
            <EditorSection
              title="Product details"
              description="Give your product a clear name and a useful description."
            >
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="new-product-name"
                    className="text-xs font-medium text-stone-600"
                  >
                    Product name
                  </label>
                  <EnvironmentInput
                    id="new-product-name"
                    placeholder="e.g. Premium seedless raisins, 200g"
                    aria-invalid={!!errors.name}
                    {...form.register("name")}
                  />
                  {errors.name && (
                    <p role="alert" className="mt-2 text-xs text-red-800">
                      Enter a product name of 1–200 characters.
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="new-product-description"
                    className="text-xs font-medium text-stone-600"
                  >
                    Description{" "}
                    <span className="font-normal text-stone-400">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    id="new-product-description"
                    rows={6}
                    className={inputClass}
                    {...form.register("description")}
                  />
                </div>
              </div>
            </EditorSection>
            <EditorSection
              title="Initial pricing"
              description="This price is saved with the draft. Variant stock can be set after publication."
            >
              <div className="max-w-xs">
                <label
                  htmlFor="new-product-price"
                  className="text-xs font-medium text-stone-600"
                >
                  Regular price · {currency.toUpperCase()}
                </label>
                <Input
                  id="new-product-price"
                  inputMode="decimal"
                  placeholder="0.00"
                  aria-invalid={!!errors.price}
                  {...form.register("price")}
                />
                <p className="mt-2 text-xs text-stone-400">
                  Enter a positive price per unit in {currency.toUpperCase()}.
                </p>
                {errors.price && (
                  <p role="alert" className="mt-2 text-xs text-red-800">
                    Enter a positive initial price.
                  </p>
                )}
              </div>
            </EditorSection>
            <EditorSection
              title="Product images"
              description="Optional now. You can add more and choose the main image after saving."
            >
              <ImageSelection
                registration={form.register("picture", { onChange: choose })}
                previews={previews}
                clear={() => {
                  form.resetField("picture");
                  clear();
                }}
                capacity={10}
              />
              {!!previews.length && (
                <p className="mt-4 text-xs leading-5 text-stone-500">
                  These images will be saved privately with your draft. The
                  first saved image becomes the main image; you can change it in
                  the draft gallery.
                </p>
              )}
            </EditorSection>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white px-5 py-4">
              <span className="text-xs text-stone-500">
                Saving does not publish your product.
              </span>
              <Button className="min-h-10 rounded-lg px-5 py-2 text-xs">
                {busy ? "Saving draft…" : "Save product draft"}
              </Button>
            </div>
          </fieldset>
          <aside className="space-y-6">
            <EditorSection title="Before publishing">
              <ol className="space-y-5 text-xs leading-5 text-stone-500">
                <li>
                  <span className="mb-1 block font-semibold text-stone-700">
                    1. Save a private draft
                  </span>
                  Add the product name, initial price and optional images.
                </li>
                <li>
                  <span className="mb-1 block font-semibold text-stone-700">
                    2. Review the gallery
                  </span>
                  Check saved images and choose the main product image.
                </li>
                <li>
                  <span className="mb-1 block font-semibold text-stone-700">
                    3. Publish explicitly
                  </span>
                  Publishing is a separate confirmed action. Configure tracked
                  stock before accepting orders.
                </li>
              </ol>
            </EditorSection>
            {message && (
              <p
                role="alert"
                className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"
              >
                {message}
              </p>
            )}
            {createdId && (
              <Link
                href={`/admin/drafts/${createdId}`}
                className="block rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm text-[#244b3f] underline"
              >
                Open saved draft →
              </Link>
            )}
          </aside>
        </div>
      </form>
    </main>
  );
}
