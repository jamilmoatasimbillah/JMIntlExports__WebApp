"use client";

import Link from "next/link";

import type { ProductDraft } from "@/shared/database/drafts";
import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { ProductPictureForm } from "@/features/admin/components/ProductPictureForm";
import { useDraftLogic } from "@/features/admin/draft-useLogic";

export function DraftEditor({ initial }: { initial: ProductDraft }) {
  const logic = useDraftLogic(initial);
  return (
    <main>
      <Link href="/admin/products" className="text-sm underline">
        ← Products
      </Link>
      <h1 className="mt-5 font-serif text-4xl">
        {logic.draft.product_id ? "Publication follow-up" : "Unpublished draft"}
      </h1>
      <p className="mt-3 text-sm text-stone-600">
        {logic.draft.product_id
          ? "The product is already live. Review its picture upload without creating another product."
          : "This draft is private. Publishing is a separate action after you finish reviewing it."}
      </p>
      <p
        role="status"
        aria-live="polite"
        className="my-5 rounded-xl bg-white p-4 text-sm"
      >
        {logic.message || "Draft changes are saved separately from publishing."}
      </p>
      {logic.draft.product_id && (
        <Link
          href={`/admin/products/${logic.draft.product_id}`}
          className="mb-5 inline-block text-sm underline"
        >
          Open published product and review pictures
        </Link>
      )}
      {!logic.draft.product_id && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <form
            onSubmit={logic.save}
            noValidate
            className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6"
          >
            <h2 className="font-serif text-2xl">Draft details</h2>
            <fieldset disabled={logic.pending} className="space-y-5">
              <label className="block text-sm font-semibold">
                Name
                <Input {...logic.form.register("name")} />
              </label>
              <label className="block text-sm font-semibold">
                Description
                <textarea
                  rows={5}
                  className={inputClass}
                  {...logic.form.register("description")}
                />
              </label>
              <label className="block text-sm font-semibold">
                Price ({logic.draft.currency.toUpperCase()})
                <Input inputMode="decimal" {...logic.form.register("price")} />
              </label>
              {Object.keys(logic.form.formState.errors).length > 0 && (
                <p role="alert" className="text-sm text-red-800">
                  Check the product name and price.
                </p>
              )}
              <Button>Save draft details</Button>
            </fieldset>
          </form>
          <div className="space-y-5">
            {logic.draft.has_image && (
              // Preview route authenticates every request and disables caching.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/admin/drafts/${logic.draft.id}/image?revision=${logic.draft.revision}`}
                alt="Saved draft picture"
                className="max-h-72 w-full rounded-2xl object-contain"
              />
            )}
            <ProductPictureForm
              draft
              upload={logic.upload}
              pending={logic.pending}
            />
          </div>
        </div>
      )}
      <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="font-serif text-2xl">
          {logic.draft.product_id
            ? "Finish picture upload"
            : "Ready to publish?"}
        </h2>
        <p className="mt-3 text-sm leading-6 text-amber-900">
          Publishing makes the product available immediately. Your saved picture
          attaches just after creation. If attachment fails, the product can be
          live without a picture; use this page to review the result.
        </p>
        <Button
          className="mt-5"
          type="button"
          disabled={logic.pending}
          onClick={logic.publish}
        >
          {logic.pending
            ? "Working…"
            : logic.draft.product_id
              ? "Retry picture attachment"
              : "Publish product"}
        </Button>
      </section>
    </main>
  );
}
