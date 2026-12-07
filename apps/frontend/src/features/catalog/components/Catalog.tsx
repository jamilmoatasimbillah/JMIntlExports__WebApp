import Link from "next/link";
import { HomeHero } from "@/features/catalog/components/HomeHero";

import type { Catalog as CatalogData } from "@/shared/types/storefront";
import { RetryCatalog } from "@/features/catalog/components/RetryCatalog";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { StoreLayout } from "@/features/catalog/components/StoreLayout";

interface CatalogProps {
  catalog: CatalogData | null;
  channelId: string;
  returnOrigin: string;
  error: boolean;
  categories?: { name: string; slug: string }[];
  categoryError?: boolean;
  activeCategory?: string;
  preview?: boolean;
}

export function Catalog({
  catalog,
  error,
  categories = [],
  categoryError = false,
  activeCategory = "",
  preview = false,
}: CatalogProps) {
  const ProductsHeading = preview ? "h2" : "h1";

  return (
    <StoreLayout>
      {preview && <HomeHero />}

      <section
        id="products"
        aria-labelledby="products-title"
        className={`mx-auto max-w-6xl scroll-mt-6 px-6 sm:px-12 ${preview ? "" : "pt-10"}`}
      >
        <div className="mb-7 flex items-baseline justify-between gap-4 border-t border-[#deded2] pt-8">
          <ProductsHeading id="products-title" className="font-serif text-3xl">
            Our products
          </ProductsHeading>
          {preview ? (
            <Link
              href="/products"
              className="shrink-0 text-sm font-medium underline underline-offset-4 hover:text-[#687b58]"
            >
              See all products <span aria-hidden="true">→</span>
            </Link>
          ) : (
            catalog && (
              <span className="text-xs text-stone-500">
                {catalog.count} {catalog.count === 1 ? "product" : "products"}
              </span>
            )
          )}
        </div>

        {!preview && categories.length > 0 && (
          <nav
            aria-label="Product categories"
            className="mb-6 flex flex-wrap gap-3 text-sm"
          >
            <Link
              href="/products#products"
              aria-current={!activeCategory ? "page" : undefined}
              className="rounded-full border border-stone-300 px-4 py-2 aria-[current=page]:bg-[#244b3f] aria-[current=page]:text-white"
            >
              All products
            </Link>
            {categories.map((category) => (
              <Link
                key={category.slug}
                href={`/products?category=${encodeURIComponent(category.slug)}#products`}
                aria-current={
                  activeCategory === category.slug ? "page" : undefined
                }
                className="rounded-full border border-stone-300 px-4 py-2 aria-[current=page]:bg-[#244b3f] aria-[current=page]:text-white"
              >
                {category.name}
              </Link>
            ))}
          </nav>
        )}
        {!preview && categoryError && (
          <p role="status" className="mb-5 text-sm text-stone-600">
            Category filters are temporarily unavailable. You can still browse
            all products. <RetryCatalog />
          </p>
        )}
        {!preview && activeCategory && (
          <Link
            href="/products#products"
            className="mb-5 inline-block text-sm underline"
          >
            Clear category filter
          </Link>
        )}

        {catalog?.testMode && (
          <p
            role="status"
            className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"
          >
            Our checkout is currently in test mode. Live payments are not
            available yet.
          </p>
        )}
        {catalog && !catalog.testMode && !catalog.paymentsAvailable && (
          <p role="status" className="mb-6 rounded-xl bg-stone-100 p-4 text-sm">
            Ordering is temporarily unavailable while we finish setting up
            payments.
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-[#deded2] bg-white p-10 text-center"
          >
            <h3 className="font-serif text-2xl">
              We couldn’t load the collection
            </h3>
            <p className="mt-3 text-sm text-stone-600">
              Please try again in a moment.
            </p>
            <RetryCatalog />
          </div>
        )}

        {catalog?.products.length === 0 && (
          <div className="rounded-2xl border border-[#deded2] p-10 text-center">
            <h3 className="font-serif text-2xl">
              {catalog.count
                ? "No products on this page"
                : "Something good is on its way"}
            </h3>
            <p className="mt-3 text-sm text-stone-600">
              {catalog.count
                ? "Return to the first page to browse the collection."
                : "Our collection will be available here soon. Please check back."}
            </p>
            {catalog.count > 0 && (
              <Link href="/products" className="mt-4 inline-block underline">
                Back to products
              </Link>
            )}
          </div>
        )}

        <div
          className={`grid gap-6 sm:grid-cols-2 ${preview ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
        >
          {catalog &&
            (preview ? catalog.products.slice(0, 4) : catalog.products).map(
              (product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  currencyCode={
                    product.variants[0]?.prices[0]?.currency_code ??
                    catalog.currencyCode
                  }
                  browseQuery={`?${new URLSearchParams({ page: String(catalog.page), ...(activeCategory ? { category: activeCategory } : {}) })}`}
                />
              ),
            )}
        </div>

        {preview && (
          <div className="mt-8 text-center">
            <Link
              href="/products"
              className="inline-flex min-h-12 items-center gap-6 rounded-full border border-[#244b3f] px-7 py-3 text-sm font-semibold hover:bg-[#244b3f] hover:text-white"
            >
              Explore all products <span aria-hidden="true">↗</span>
            </Link>
          </div>
        )}

        {!preview && catalog && catalog.count > catalog.pageSize && (
          <nav
            aria-label="Product pages"
            className="mt-8 flex items-center justify-between text-sm"
          >
            {catalog.page > 1 ? (
              <Link
                href={`/products?page=${catalog.page - 1}${activeCategory ? `&category=${encodeURIComponent(activeCategory)}` : ""}#products`}
                className="underline underline-offset-4"
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span>
              Page {catalog.page} of{" "}
              {Math.ceil(catalog.count / catalog.pageSize)}
            </span>
            {catalog.page * catalog.pageSize < catalog.count ? (
              <Link
                href={`/products?page=${catalog.page + 1}${activeCategory ? `&category=${encodeURIComponent(activeCategory)}` : ""}#products`}
                className="underline underline-offset-4"
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}

        {preview && (
          <section
            aria-labelledby="product-range-title"
            className="mt-14 border-t border-[#deded2] pt-10"
          >
            <p className="text-xs font-semibold tracking-[0.15em] text-[#687b58] uppercase">
              What we deal in
            </p>
            <h2 id="product-range-title" className="mt-3 font-serif text-3xl">
              From dry fruits to fresh produce.
            </h2>
            <div className="mt-7 grid gap-6 sm:grid-cols-3">
              {[
                {
                  title: "Dry fruits",
                  description:
                    "Almonds, cashews, raisins, and more for snacking, cooking, and business supply.",
                },
                {
                  title: "Potatoes",
                  description:
                    "A versatile kitchen staple for everyday meals, food preparation, and trade.",
                },
                {
                  title: "Onions",
                  description:
                    "An essential ingredient for home kitchens and food businesses alike.",
                },
              ].map((family) => (
                <div
                  key={family.title}
                  className="rounded-2xl bg-[#eeeee5] p-6"
                >
                  <h3 className="font-serif text-2xl">{family.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-stone-600">
                    {family.description}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-xs leading-6 text-stone-500">
              Browse the published products above for current variants, pack
              sizes, and prices. Availability is checked when you add items and
              before checkout.
            </p>
          </section>
        )}
      </section>
    </StoreLayout>
  );
}
