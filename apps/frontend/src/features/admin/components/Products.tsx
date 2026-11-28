"use client";

import Link from "next/link";

import type { ProductDraft } from "@/shared/database/drafts";
import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { safeImageUrl } from "@/shared/utils/storefront";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { useProductsLogic } from "@/features/admin/useLogic";

export function Products({ drafts }: { drafts: ProductDraft[] }) {
  const logic = useProductsLogic();

  return (
    <main>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl">Products</h1>
          <p className="mt-3 text-sm text-stone-600">
            Manage the collection, variant prices, and available stock.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="rounded-full bg-[#244b3f] px-6 py-3 text-sm font-semibold text-white"
        >
          New physical product
        </Link>
      </div>

      {drafts.length > 0 && (
        <section aria-labelledby="drafts-title" className="mt-8 space-y-3">
          <h2 id="drafts-title" className="font-serif text-2xl">
            Local drafts & publication follow-up
          </h2>
          {drafts.map((draft) => (
            <article
              key={draft.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-5"
            >
              <div>
                <h3 className="font-semibold">{draft.name}</h3>
                <p className="mt-1 text-sm text-stone-500">
                  {draft.product_id
                    ? "Published · picture needs review"
                    : "Unpublished · visible only to administrators"}
                </p>
              </div>
              <Link
                href={`/admin/drafts/${draft.id}`}
                className="text-sm underline"
              >
                {draft.product_id ? "Review publication" : "Edit draft"}
              </Link>
            </article>
          ))}
        </section>
      )}

      <form
        onSubmit={logic.submit}
        className="my-8 flex flex-wrap items-end gap-4"
      >
        <label className="min-w-48 flex-1 text-sm font-semibold">
          Search name or SKU
          <Input {...logic.form.register("q")} maxLength={200} />
        </label>
        <label className="text-sm font-semibold">
          Status
          <select className={inputClass} {...logic.form.register("status")}>
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <Button disabled={logic.loading}>Search</Button>
      </form>

      {logic.loading && <p role="status">Loading products…</p>}
      {logic.error && (
        <div
          role="alert"
          className="my-5 rounded-xl bg-red-50 p-4 text-sm text-red-800"
        >
          {logic.error}
          <button
            type="button"
            onClick={logic.retry}
            className="ml-3 underline"
          >
            Retry
          </button>
        </div>
      )}
      {!logic.loading && !logic.error && logic.data?.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-stone-300 p-10">
          No products match your search.
        </p>
      )}
      {!logic.loading &&
        !logic.error &&
        logic.data?.data.map((product) => (
          <article
            key={product.id}
            className="mb-4 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-stone-200 bg-white p-6"
          >
            <div className="flex items-start gap-4">
              {safeImageUrl(product.thumbnail ?? null) && (
                // Provider images have dynamic CDN hosts; keep the existing storefront image policy.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={safeImageUrl(product.thumbnail ?? null)}
                  alt=""
                  width={64}
                  height={64}
                  className="h-16 w-16 shrink-0 rounded-xl object-cover"
                />
              )}
              <div>
                <Link
                  href={`/admin/products/${product.id}`}
                  className="text-lg font-semibold underline underline-offset-4"
                >
                  {product.title}
                </Link>
                <p className="mt-2 text-sm text-stone-500">
                  {product.status} · {product.type}
                </p>
                <ul className="mt-3 space-y-1 text-sm text-stone-600">
                  {product.variants?.map((variant) => (
                    <li key={variant.id}>
                      {variant.sku || variant.title || "Default variant"} ·{" "}
                      {variant.prices
                        .map(
                          (price) =>
                            `${price.currency_code.toUpperCase()} ${displayUnits(price.sale_amount ?? price.amount, price.currency_code)}`,
                        )
                        .join(" / ")}{" "}
                      ·{" "}
                      {variant.manage_inventory
                        ? `${variant.inventory_quantity ?? 0} in stock`
                        : "Stock untracked"}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Link
              href={`/admin/products/${product.id}`}
              className="text-sm font-semibold text-[#244b3f] underline"
            >
              Manage product →
            </Link>
          </article>
        ))}

      {logic.data && !logic.loading && !logic.error && (
        <nav
          aria-label="Product pages"
          className="mt-6 flex items-center justify-between text-sm"
        >
          <button
            type="button"
            disabled={logic.filter.page <= 1}
            onClick={() => logic.page(logic.filter.page - 1)}
            className="underline disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {logic.filter.page} of{" "}
            {Math.max(
              1,
              Math.ceil(logic.data.meta.total / logic.data.meta.per_page),
            )}
          </span>
          <button
            type="button"
            disabled={
              logic.filter.page * logic.data.meta.per_page >=
              logic.data.meta.total
            }
            onClick={() => logic.page(logic.filter.page + 1)}
            className="underline disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}
