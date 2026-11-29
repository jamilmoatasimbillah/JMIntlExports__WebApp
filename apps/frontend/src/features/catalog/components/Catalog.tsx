import Link from "next/link";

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
}

export function Catalog({
  catalog,
  channelId,
  returnOrigin,
  error,
  categories = [],
  categoryError = false,
  activeCategory = "",
}: CatalogProps) {
  return (
    <StoreLayout>
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-14 sm:px-12 sm:pt-24">
        <p className="text-xs font-semibold tracking-[0.2em] text-[#687b58] uppercase">
          The JM collection
        </p>
        <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-[1.08] tracking-tight sm:text-7xl">
          Simple pleasures.
          <br />
          <span className="text-[#6c7952]">Thoughtfully selected.</span>
        </h1>
        <p className="mt-6 max-w-lg text-base leading-8 text-stone-600">
          Explore our collection, find your everyday favourites, and order in a
          few simple steps.
        </p>
        <a
          href="#products"
          className="mt-8 inline-flex items-center gap-4 border-b border-[#244b3f] pb-2 text-sm font-semibold"
        >
          Discover our products <span aria-hidden="true">↓</span>
        </a>
      </section>

      <section
        id="products"
        aria-labelledby="products-title"
        className="mx-auto max-w-6xl scroll-mt-6 px-6 sm:px-12"
      >
        <div className="mb-7 flex items-baseline justify-between gap-4 border-t border-[#deded2] pt-8">
          <h2 id="products-title" className="font-serif text-3xl">
            Shop our collection
          </h2>
          {catalog && (
            <span className="text-xs text-stone-500">
              {catalog.count} {catalog.count === 1 ? "product" : "products"}
            </span>
          )}
        </div>

        {categories.length > 0 && (
          <nav
            aria-label="Product categories"
            className="mb-6 flex flex-wrap gap-3 text-sm"
          >
            <Link
              href="/#products"
              aria-current={!activeCategory ? "page" : undefined}
              className="rounded-full border border-stone-300 px-4 py-2 aria-[current=page]:bg-[#244b3f] aria-[current=page]:text-white"
            >
              All products
            </Link>
            {categories.map((category) => (
              <Link
                key={category.slug}
                href={`/?category=${encodeURIComponent(category.slug)}#products`}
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
        {categoryError && (
          <p role="status" className="mb-5 text-sm text-stone-600">
            Category filters are temporarily unavailable. You can still browse
            all products. <RetryCatalog />
          </p>
        )}
        {activeCategory && (
          <Link
            href="/#products"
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
              <Link href="/" className="mt-4 inline-block underline">
                Back to products
              </Link>
            )}
          </div>
        )}

        <div className="space-y-8">
          {catalog?.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              channelId={channelId}
              returnOrigin={returnOrigin}
              currencyCode={
                product.variants[0]?.prices[0]?.currency_code ??
                catalog.currencyCode
              }
              checkoutEnabled={catalog.paymentsAvailable || catalog.testMode}
              testMode={catalog.testMode}
            />
          ))}
        </div>

        {catalog && catalog.count > catalog.pageSize && (
          <nav
            aria-label="Product pages"
            className="mt-8 flex items-center justify-between text-sm"
          >
            {catalog.page > 1 ? (
              <Link
                href={`/?page=${catalog.page - 1}${activeCategory ? `&category=${encodeURIComponent(activeCategory)}` : ""}#products`}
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
                href={`/?page=${catalog.page + 1}${activeCategory ? `&category=${encodeURIComponent(activeCategory)}` : ""}#products`}
                className="underline underline-offset-4"
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}

        <div className="mt-12 grid gap-6 border-t border-[#deded2] pt-8 text-sm sm:grid-cols-3">
          <p>
            <span className="mb-2 block text-xs tracking-wider text-[#687b58]">
              01 / EXPLORE
            </span>
            Find something you love
          </p>
          <p>
            <span className="mb-2 block text-xs tracking-wider text-[#687b58]">
              02 / CHOOSE
            </span>
            Select your quantity
          </p>
          <p>
            <span className="mb-2 block text-xs tracking-wider text-[#687b58]">
              03 / CHECKOUT
            </span>
            Delivery and payment in one place
          </p>
        </div>
      </section>
    </StoreLayout>
  );
}
