import Link from "next/link";

import { ProductImage } from "@/shared/components/storefront/ProductImage";
import type { StorefrontProduct } from "@/shared/types/storefront";
import { variantPriceRange } from "@/shared/utils/catalogue-price";

interface ProductCardProps {
  product: StorefrontProduct;
  currencyCode: string;
  browseQuery?: string;
}

export function ProductCard({
  product,
  currencyCode,
  browseQuery = "",
}: ProductCardProps) {
  const variants = product.variants.filter((variant) => variant.is_available);
  const range = variantPriceRange(product.variants, currencyCode);
  const href = `/products/${encodeURIComponent(product.id)}${browseQuery}`;

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e4e3d8] bg-white transition-shadow hover:shadow-lg hover:shadow-[#244b3f]/5">
      <Link
        href={href}
        className="block bg-[#f1f0e8] p-6"
        aria-label={`View ${product.title}`}
      >
        <ProductImage
          product={product}
          className="aspect-[4/3] w-full object-contain transition-transform duration-300 group-hover:scale-105"
        />
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <p className="text-[10px] font-semibold tracking-[0.18em] text-[#69765d] uppercase">
          The JM collection
        </p>
        <h3 className="mt-2 font-serif text-2xl leading-tight">
          <Link href={href} className="hover:underline">
            {product.title}
          </Link>
        </h3>
        <p className="mt-4 text-lg font-semibold">
          {range ?? "Price unavailable"}
        </p>
        <p className="mt-2 mb-5 text-sm leading-6 text-stone-600">
          {variants.length
            ? variants.map((variant) => variant.title).join(" · ")
            : "Currently unavailable"}
        </p>
        <Link
          href={href}
          className="mt-auto flex min-h-11 items-center justify-between gap-3 border-t border-[#e4e3d8] pt-4 text-sm font-semibold"
        >
          View details <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </article>
  );
}
