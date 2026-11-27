"use client";

import type { Category } from "@/shared/types/admin";
import { Button } from "@/shared/ui/atoms/Button";
import { Input } from "@/shared/ui/atoms/Input";
import { useCategoryLogic } from "@/features/admin/useLogic";

export function Categories({ initial }: { initial: Category[] }) {
  const logic = useCategoryLogic(initial);
  const errors = logic.form.formState.errors;

  return (
    <main>
      <h1 className="font-serif text-4xl">Categories</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-600">
        Organize products in this storefront. These categories are managed here
        and do not change Hostinger Store Manager collections.
      </p>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_1.4fr]">
        <form
          onSubmit={logic.submit}
          noValidate
          className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6"
        >
          <h2 className="font-serif text-2xl">
            {logic.editing ? "Edit category" : "New category"}
          </h2>
          <fieldset disabled={logic.pending} className="space-y-5">
            <div>
              <label htmlFor="category-name" className="text-sm font-semibold">
                Name
              </label>
              <Input
                id="category-name"
                aria-invalid={!!errors.name}
                {...logic.form.register("name")}
              />
              {errors.name && (
                <p role="alert" className="mt-1 text-sm text-red-800">
                  {errors.name.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="category-slug" className="text-sm font-semibold">
                Slug
              </label>
              <Input
                id="category-slug"
                placeholder="dried-fruit"
                aria-invalid={!!errors.slug}
                {...logic.form.register("slug")}
              />
              {errors.slug && (
                <p role="alert" className="mt-1 text-sm text-red-800">
                  {errors.slug.message}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Button>
                {logic.form.formState.isSubmitting
                  ? "Saving…"
                  : "Save category"}
              </Button>
              {logic.editing && (
                <button
                  type="button"
                  onClick={() => logic.edit()}
                  className="text-sm underline"
                >
                  Cancel edit
                </button>
              )}
            </div>
          </fieldset>
        </form>

        <section aria-label="Existing categories" className="space-y-3">
          {!logic.categories.length && (
            <p className="rounded-2xl border border-dashed border-stone-300 p-8 text-sm">
              No categories yet. Create your first category to organize the
              collection.
            </p>
          )}
          {logic.categories.map((category) => (
            <article
              key={category.id}
              className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-stone-200 bg-white p-6"
            >
              <div>
                <h2 className="font-semibold">{category.name}</h2>
                <p className="mt-1 text-sm text-stone-500">
                  {category.slug} · {category.product_ids.length} assigned
                  products
                </p>
              </div>
              <div className="flex gap-4 text-sm">
                <button
                  type="button"
                  disabled={logic.pending}
                  onClick={() => logic.edit(category)}
                  className="underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={logic.pending}
                  onClick={() => logic.remove(category)}
                  className="text-red-800 underline"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </section>
      </div>
      <p role="status" className="mt-5 text-sm">
        {logic.message}
      </p>
    </main>
  );
}
