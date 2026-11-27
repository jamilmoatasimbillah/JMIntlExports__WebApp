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
  const { form, submit, message, uncertain } = useCreateLogic(requestId);

  return (
    <main className="max-w-2xl">
      <Link href="/admin/products" className="text-sm underline">
        ← Products
      </Link>
      <h1 className="mt-5 font-serif text-4xl">New physical product</h1>
      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        Creating this product publishes it immediately. After creation, add
        categories and adjust stock on its management page.
      </p>
      <form
        onSubmit={submit}
        noValidate
        className="mt-6 space-y-5 rounded-2xl border border-stone-200 bg-white p-6"
      >
        <fieldset
          disabled={form.formState.isSubmitting || uncertain}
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
          {Object.keys(form.formState.errors).length > 0 && (
            <p role="alert" className="text-sm text-red-800">
              Enter a product name and a positive price.
            </p>
          )}
          <Button>
            {form.formState.isSubmitting
              ? "Creating…"
              : "Create and publish product"}
          </Button>
        </fieldset>
        {message && (
          <p role="alert" className="text-sm text-red-800">
            {message}
          </p>
        )}
        {uncertain && (
          <Link href="/admin/products" className="block text-sm underline">
            Check the product list
          </Link>
        )}
      </form>
    </main>
  );
}
