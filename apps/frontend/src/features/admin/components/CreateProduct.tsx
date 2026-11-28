"use client";

import Link from "next/link";

import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { useCreateLogic } from "@/features/admin/useLogic";

export function CreateProduct({
  requestId,
  currency,
}: {
  requestId: string;
  currency: string;
}) {
  const { form, submit, message, createdId, preview, choose } =
    useCreateLogic(requestId);

  return (
    <main className="max-w-2xl">
      <Link href="/admin/products" className="text-sm underline">
        ← Products
      </Link>
      <h1 className="mt-5 font-serif text-4xl">New physical product</h1>
      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        Save a private draft first. Add a picture and review the details before
        choosing Publish product. Saving a draft does not publish it.
      </p>
      <form
        onSubmit={submit}
        noValidate
        className="mt-6 space-y-5 rounded-2xl border border-stone-200 bg-white p-6"
      >
        <fieldset
          disabled={form.formState.isSubmitting || !!createdId}
          className="space-y-5"
        >
          <label className="block text-sm font-semibold">
            Product name
            <Input {...form.register("name")} />
          </label>
          <label className="block text-sm font-semibold">
            Description
            <textarea
              className={inputClass}
              rows={5}
              {...form.register("description")}
            />
          </label>
          <label className="block text-sm font-semibold">
            Initial price ({currency.toUpperCase()})
            <Input
              inputMode="decimal"
              placeholder="0.00"
              {...form.register("price")}
            />
          </label>
          <label className="block text-sm font-semibold">
            Picture (optional)
            <Input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              {...form.register("picture", { onChange: choose })}
            />
          </label>
          <p className="text-xs text-stone-500">
            JPEG, PNG, GIF, or WebP, up to 15 MiB.
          </p>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="Selected picture preview"
              className="max-h-64 max-w-full rounded-xl object-contain"
            />
          )}
          {Object.keys(form.formState.errors).length > 0 && (
            <p role="alert" className="text-sm text-red-800">
              Enter a product name and a positive price.
            </p>
          )}
          <Button>
            {form.formState.isSubmitting ? "Saving draft…" : "Save draft"}
          </Button>
        </fieldset>
        {message && (
          <p role="alert" className="text-sm text-red-800">
            {message}
          </p>
        )}
        {createdId && (
          <Link
            href={`/admin/drafts/${createdId}`}
            className="block text-sm underline"
          >
            Open saved draft
          </Link>
        )}
      </form>
    </main>
  );
}
