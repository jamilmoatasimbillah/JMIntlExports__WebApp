"use client";

import Link from "next/link";

import { AdminBackLink } from "@/features/admin/components/AdminBackLink";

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
  const { form, submit, message, createdId, previews, choose } =
    useCreateLogic(requestId);

  return (
    <main className="max-w-2xl">
      <AdminBackLink />
      <h1 className="mt-5 font-serif text-4xl">New physical product</h1>
      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        Save a private draft first. Add pictures and review the details before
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
            Pictures (optional)
            <Input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/gif,image/webp"
              {...form.register("picture", { onChange: choose })}
            />
          </label>
          <p className="text-xs text-stone-500">
            Select up to 10 JPEG, PNG, GIF, or WebP pictures, up to 15 MiB each.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {previews.map((picture, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={picture.url}
                src={picture.url}
                alt={`Selected picture ${index + 1}`}
                className="h-28 w-full rounded-xl object-contain"
              />
            ))}
          </div>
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
